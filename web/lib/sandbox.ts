import { buildPaymentKey, type PolicySpec } from "@pactkit/sdk";

export interface SandboxReceipt {
  paymentKey: string;
  nonce: string;
  payer: string;
  receiver: string;
  amount: string;
  denom: string;
}

export interface SandboxRegistry {
  name: string;
  custody: boolean;
  paused: boolean;
  spec: PolicySpec | null;
  receipts: SandboxReceipt[];
  spent: Record<string, Record<string, string>>;
}

export interface SandboxState {
  registries: Record<string, SandboxRegistry>;
}

export interface PayInput {
  name: string;
  payer: string;
  receiver: string;
  nonce: string;
  amount: bigint;
  denom: string;
  sentAmount: bigint;
  sentDenom: string;
  now: number;
}

export interface PayOutcome {
  ok: boolean;
  message: string;
  paymentKey?: string;
  state: SandboxState;
}

export function emptyState(): SandboxState {
  return { registries: {} };
}

export function createRegistry(state: SandboxState, name: string, custody: boolean): SandboxState {
  if (!/^[a-z][a-z0-9_-]{0,31}$/.test(name)) {
    throw new Error("paykit: bad registry name");
  }
  if (state.registries[name]) {
    throw new Error("paykit: registry exists");
  }
  return {
    registries: {
      ...state.registries,
      [name]: { name, custody, paused: false, spec: null, receipts: [], spent: {} },
    },
  };
}

export function savePolicy(state: SandboxState, name: string, spec: PolicySpec | null): SandboxState {
  const reg = mustReg(state, name);
  return put(state, { ...reg, spec });
}

export function setPaused(state: SandboxState, name: string, paused: boolean): SandboxState {
  const reg = mustReg(state, name);
  return put(state, { ...reg, paused });
}

export function applyPay(state: SandboxState, input: PayInput): PayOutcome {
  if (input.sentAmount !== input.amount || input.sentDenom !== input.denom || input.amount <= 0n) {
    return { ok: false, message: "paykit: exact amount required", state };
  }
  let paymentKey: string;
  try {
    paymentKey = buildPaymentKey(input.nonce, input.amount, input.denom, input.receiver);
  } catch (err) {
    return { ok: false, message: errorText(err), state };
  }
  const reg = state.registries[input.name];
  if (!reg) {
    return { ok: false, message: "paykit: unknown registry", state };
  }
  if (reg.receipts.some((rc) => rc.paymentKey === paymentKey)) {
    return { ok: false, message: "paykit: duplicate payment", state };
  }
  if (reg.paused) {
    return { ok: false, message: "paykit: registry paused", state };
  }
  const spent = cloneSpent(reg.spent);
  if (reg.spec) {
    const failure = evalSpec(reg.spec, input, spent, false);
    if (failure) {
      return { ok: false, message: `paykit: ${failure}`, state };
    }
    evalSpec(reg.spec, input, spent, true);
  }
  const next: SandboxRegistry = {
    ...reg,
    spent,
    receipts: [
      ...reg.receipts,
      {
        paymentKey,
        nonce: input.nonce,
        payer: input.payer,
        receiver: input.receiver,
        amount: input.amount.toString(),
        denom: input.denom,
      },
    ],
  };
  return {
    ok: true,
    message: "PaymentProcessed",
    paymentKey,
    state: put(state, next),
  };
}

function mustReg(state: SandboxState, name: string): SandboxRegistry {
  const reg = state.registries[name];
  if (!reg) {
    throw new Error("paykit: unknown registry");
  }
  return reg;
}

function put(state: SandboxState, reg: SandboxRegistry): SandboxState {
  return { registries: { ...state.registries, [reg.name]: reg } };
}

function cloneSpent(spent: SandboxRegistry["spent"]): SandboxRegistry["spent"] {
  const out: SandboxRegistry["spent"] = {};
  for (const [key, buckets] of Object.entries(spent)) {
    out[key] = { ...buckets };
  }
  return out;
}

function evalSpec(spec: PolicySpec, input: PayInput, spent: SandboxRegistry["spent"], record: boolean): string | null {
  switch (spec.op) {
    case "all":
      for (const child of spec.children ?? []) {
        const err = evalSpec(child, input, spent, false);
        if (err) {
          return err;
        }
      }
      if (record) {
        for (const child of spec.children ?? []) {
          evalSpec(child, input, spent, true);
        }
      }
      return null;
    case "any": {
      let last = "policy: any requires children";
      for (const child of spec.children ?? []) {
        const err = evalSpec(child, input, spent, false);
        if (!err) {
          if (record) {
            evalSpec(child, input, spent, true);
          }
          return null;
        }
        last = err;
      }
      return last;
    }
    case "not": {
      const child = spec.children?.[0];
      if (!child) {
        return "policy: spec children invalid";
      }
      const err = evalSpec(child, input, spent, false);
      return err ? null : "policy: not: inner passed";
    }
    case "pause":
      return null;
    case "allow":
      return matchList(spec, input) ? null : "policy: allowlist miss";
    case "deny":
      return matchList(spec, input) ? "policy: denylist hit" : null;
    case "amount":
      return checkAmount(spec, input);
    case "spend":
      return checkSpend(spec, input, spent, record);
    default:
      return "policy: unknown spec op";
  }
}

function matchList(spec: PolicySpec, input: PayInput): boolean {
  const addrs = spec.addrs ?? [];
  if (spec.party === "receiver") {
    return addrs.includes(input.receiver);
  }
  if (spec.party === "either") {
    return addrs.includes(input.payer) || addrs.includes(input.receiver);
  }
  return addrs.includes(input.payer);
}

function checkAmount(spec: PolicySpec, input: PayInput): string | null {
  if (spec.denom !== input.denom) {
    return "policy: denom mismatch";
  }
  const min = BigInt(spec.min ?? "0");
  const max = BigInt(spec.max ?? "0");
  if (input.amount < min) {
    return "policy: amount below min";
  }
  if (input.amount > max) {
    return "policy: amount above max";
  }
  return null;
}

function checkSpend(spec: PolicySpec, input: PayInput, spent: SandboxRegistry["spent"], record: boolean): string | null {
  if (spec.denom !== input.denom) {
    return "policy: denom mismatch";
  }
  if (input.amount < 1n) {
    return "policy: amount must be positive";
  }
  const bucketSec = BigInt(spec.bucket ?? "0");
  const window = BigInt(spec.window ?? "1");
  const cap = BigInt(spec.cap ?? "0");
  if (bucketSec < 1n) {
    return "policy: bad spending cap";
  }
  if (input.now < 0) {
    return "policy: time before unix epoch";
  }
  const current = BigInt(Math.floor(input.now / Number(bucketSec)));
  const delta = window > 0n ? window - 1n : 0n;
  const from = current >= delta ? current - delta : 0n;
  const who = spec.party === "receiver" ? input.receiver : spec.party === "registry" ? input.name : input.payer;
  const key = `${spec.name ?? "spend"}|${input.name}|${who}|${input.denom}`;
  let sum = 0n;
  const buckets = spent[key] ?? {};
  for (const [id, value] of Object.entries(buckets)) {
    const bucket = BigInt(id);
    if (bucket >= from && bucket <= current) {
      sum += BigInt(value);
    }
  }
  const next = sum + input.amount;
  if (next > cap) {
    return "policy: spending cap exceeded";
  }
  if (record) {
    const row = { ...(spent[key] ?? {}) };
    const prev = BigInt(row[current.toString()] ?? "0");
    row[current.toString()] = (prev + input.amount).toString();
    spent[key] = row;
  }
  return null;
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : "paykit: bad args";
}
