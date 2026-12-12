import { asInt64, dec, type IntLike } from "./int.ts";

export const MAX_LIST_SIZE = 64;
export const MAX_BUCKETS = 32;
export const MAX_CHILDREN = 16;
export const MAX_SPEC_BYTES = 4096;

export type Party = "payer" | "receiver" | "either" | "registry";

export type PolicyOp =
  | "all"
  | "any"
  | "not"
  | "pause"
  | "allow"
  | "deny"
  | "amount"
  | "spend"
  | "rate"
  | "window";

/** Declarative rule tree. Field names match `policy.Spec` JSON. */
export interface PolicySpec {
  op: PolicyOp;
  name?: string;
  denom?: string;
  party?: Party;
  addrs?: string[];
  min?: string;
  max?: string;
  cap?: string;
  bucket?: string;
  window?: string;
  start?: string;
  end?: string;
  children?: PolicySpec[];
}

function token(name: string | undefined): string | undefined {
  if (name === undefined || name === "") {
    return undefined;
  }
  if (!/^[A-Za-z0-9_:-]{1,64}$/.test(name)) {
    throw new Error("policy: bad name");
  }
  return name;
}

function denom(value: string): string {
  if (!/^[a-z][a-z0-9]{0,15}$/.test(value)) {
    throw new Error("policy: bad denom");
  }
  return value;
}

function partyOf(value: Party, allowed: readonly Party[]): Party {
  if (!allowed.includes(value)) {
    throw new Error("policy: bad party");
  }
  return value;
}

function copyAddrs(addrs: readonly string[]): string[] {
  if (addrs.length === 0) {
    throw new Error("policy: address list is empty");
  }
  if (addrs.length > MAX_LIST_SIZE) {
    throw new Error("policy: address list exceeds cap");
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const addr of addrs) {
    if (!/^g1[0-9a-z]{10,88}$/.test(addr)) {
      throw new Error("policy: bad address");
    }
    if (seen.has(addr)) {
      throw new Error("policy: duplicate address");
    }
    seen.add(addr);
    out.push(addr);
  }
  return out;
}

export function allowlist(party: Party, addrs: readonly string[], name?: string): PolicySpec {
  return {
    op: "allow",
    name: token(name),
    party: partyOf(party, ["payer", "receiver", "either"]),
    addrs: copyAddrs(addrs),
  };
}

export function denylist(party: Party, addrs: readonly string[], name?: string): PolicySpec {
  return {
    op: "deny",
    name: token(name),
    party: partyOf(party, ["payer", "receiver", "either"]),
    addrs: copyAddrs(addrs),
  };
}

export function amountLimit(coin: string, minAmt: IntLike, maxAmt: IntLike, name?: string): PolicySpec {
  const min = asInt64(minAmt, "min");
  const max = asInt64(maxAmt, "max");
  if (min < 1n || max < min) {
    throw new Error("policy: bad amount limit");
  }
  return { op: "amount", name: token(name), denom: denom(coin), min: dec(min), max: dec(max) };
}

export function spendingCap(
  name: string,
  coin: string,
  party: Party,
  capAmt: IntLike,
  bucketSec: IntLike,
  window: IntLike,
): PolicySpec {
  const cap = asInt64(capAmt, "cap");
  const bucket = asInt64(bucketSec, "bucket");
  const span = asInt64(window, "window");
  if (cap < 1n || bucket < 1n || span < 1n || span > BigInt(MAX_BUCKETS)) {
    throw new Error("policy: bad spending cap");
  }
  return {
    op: "spend",
    name: token(name) ?? "spend",
    denom: denom(coin),
    party: partyOf(party, ["payer", "receiver", "registry"]),
    cap: dec(cap),
    bucket: dec(bucket),
    window: dec(span),
  };
}

export function rateLimit(name: string, party: Party, maxN: IntLike, bucketSec: IntLike): PolicySpec {
  const max = asInt64(maxN, "max");
  const bucket = asInt64(bucketSec, "bucket");
  if (max < 1n || bucket < 1n) {
    throw new Error("policy: bad rate limit");
  }
  return {
    op: "rate",
    name: token(name) ?? "rate",
    party: partyOf(party, ["payer", "receiver", "registry"]),
    max: dec(max),
    bucket: dec(bucket),
  };
}

export function timeWindow(start: IntLike, end: IntLike, name?: string): PolicySpec {
  const lo = asInt64(start, "start");
  const hi = asInt64(end, "end");
  if (lo === 0n && hi === 0n) {
    throw new Error("policy: bad time window");
  }
  if (lo < 0n || hi < 0n) {
    throw new Error("policy: bad time window");
  }
  if (lo !== 0n && hi !== 0n && hi <= lo) {
    throw new Error("policy: bad time window");
  }
  return { op: "window", name: token(name), start: dec(lo), end: dec(hi) };
}

export function pauseGuard(): PolicySpec {
  return { op: "pause" };
}

function group(op: "all" | "any" | "not", children: PolicySpec[]): PolicySpec {
  if (op === "not") {
    if (children.length !== 1) {
      throw new Error("policy: spec children invalid");
    }
  } else if (children.length === 0 || children.length > MAX_CHILDREN) {
    throw new Error("policy: spec children invalid");
  }
  return { op, children };
}

export function all(...children: PolicySpec[]): PolicySpec {
  return group("all", children);
}

export function any(...children: PolicySpec[]): PolicySpec {
  return group("any", children);
}

export function not(child: PolicySpec): PolicySpec {
  return group("not", [child]);
}

function writeKV(parts: string[], key: string, value: string | undefined): void {
  if (!value) {
    return;
  }
  parts.push(`${key}=${value}`);
}

function writeSpec(spec: PolicySpec, depth: number, lines: string[]): void {
  const pad = "  ".repeat(depth);
  const parts: string[] = [spec.op];
  writeKV(parts, "name", spec.name);
  switch (spec.op) {
    case "allow":
    case "deny":
      writeKV(parts, "party", spec.party);
      if (spec.addrs && spec.addrs.length > 0) {
        parts.push(`addrs=${spec.addrs.join(",")}`);
      }
      break;
    case "amount":
      writeKV(parts, "denom", spec.denom);
      parts.push(`min=${spec.min ?? "0"}`);
      parts.push(`max=${spec.max ?? "0"}`);
      break;
    case "spend":
      writeKV(parts, "denom", spec.denom);
      writeKV(parts, "party", spec.party);
      parts.push(`cap=${spec.cap ?? "0"}`);
      parts.push(`bucket=${spec.bucket ?? "0"}`);
      parts.push(`window=${spec.window ?? "0"}`);
      break;
    case "rate":
      writeKV(parts, "party", spec.party);
      parts.push(`max=${spec.max ?? "0"}`);
      parts.push(`bucket=${spec.bucket ?? "0"}`);
      break;
    case "window":
      parts.push(`start=${spec.start ?? "0"}`);
      parts.push(`end=${spec.end ?? "0"}`);
      break;
    default:
      break;
  }
  lines.push(pad + parts.join(" "));
  if (spec.op === "all" || spec.op === "any" || spec.op === "not") {
    for (const child of spec.children ?? []) {
      writeSpec(child, depth + 1, lines);
    }
    lines.push(`${pad}end`);
  }
}

/** Text form stored by `paykit.SetPolicy` (`Spec.Canonical`). */
export function canonical(spec: PolicySpec): string {
  const lines: string[] = [];
  writeSpec(spec, 0, lines);
  const text = `${lines.join("\n")}\n`;
  if (text.length > MAX_SPEC_BYTES) {
    throw new Error("policy: spec exceeds size cap");
  }
  return text;
}
