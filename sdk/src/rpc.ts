import { asBigInt, asBool, asFields, asString, parseQEval, type Printed } from "./parse.ts";
import { demoStorePath, paykitPath } from "./paths.ts";

export interface RegistryInfo {
  name: string;
  admin: string;
  pendingAdmin: string;
  custody: boolean;
  expiryBlocks: bigint;
  paused: boolean;
  specText: string;
  createdHeight: bigint;
  nextSeq: bigint;
}

export interface ReceiptInfo {
  seq: bigint;
  registry: string;
  nonce: string;
  payer: string;
  receiver: string;
  amount: bigint;
  denom: string;
  height: bigint;
  timeUnix: bigint;
  custody: boolean;
  expiresHeight: bigint;
  paymentKey: string;
}

export interface PACTClientOptions {
  namespace?: string;
  /** Overrides the paykit module path used by reads. */
  pkgPath?: string;
  rpc: string;
  fetch?: typeof fetch;
}

interface AbciResponse {
  result?: {
    response?: {
      ResponseBase?: {
        Error?: unknown;
        Data?: string | null;
        Log?: string;
      };
    };
  };
  error?: { message?: string };
}

function goQuote(value: string): string {
  let out = '"';
  for (const ch of value) {
    switch (ch) {
      case "\\":
      case '"':
        out += `\\${ch}`;
        break;
      case "\n":
        out += "\\n";
        break;
      case "\r":
        out += "\\r";
        break;
      case "\t":
        out += "\\t";
        break;
      default:
        out += ch;
        break;
    }
  }
  return `${out}"`;
}

function b64encode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) {
    bin += String.fromCharCode(b);
  }
  return btoa(bin);
}

function b64decode(data: string): string {
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function field(fields: Printed[], index: number): Printed {
  const item = fields[index];
  if (!item) {
    throw new Error("qeval: short struct");
  }
  return item;
}

function registryFrom(printed: Printed): RegistryInfo {
  const fields = asFields(printed);
  return {
    name: asString(field(fields, 0)),
    admin: asString(field(fields, 1)),
    pendingAdmin: asString(field(fields, 2)),
    custody: asBool(field(fields, 3)),
    expiryBlocks: asBigInt(field(fields, 4)),
    paused: asBool(field(fields, 5)),
    specText: asString(field(fields, 6)),
    createdHeight: asBigInt(field(fields, 7)),
    nextSeq: asBigInt(field(fields, 8)),
  };
}

function receiptFrom(printed: Printed): ReceiptInfo {
  const fields = asFields(printed);
  return {
    seq: asBigInt(field(fields, 0)),
    registry: asString(field(fields, 1)),
    nonce: asString(field(fields, 2)),
    payer: asString(field(fields, 3)),
    receiver: asString(field(fields, 4)),
    amount: asBigInt(field(fields, 5)),
    denom: asString(field(fields, 6)),
    height: asBigInt(field(fields, 7)),
    timeUnix: asBigInt(field(fields, 8)),
    custody: asBool(field(fields, 9)),
    expiresHeight: asBigInt(field(fields, 10)),
    paymentKey: asString(field(fields, 11)),
  };
}

export class PACTClient {
  readonly namespace: string;
  readonly rpc: string;
  readonly paykit: string;
  readonly demoStore: string;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: PACTClientOptions) {
    this.namespace = opts.namespace ?? "g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l";
    this.rpc = opts.rpc.replace(/\/$/, "");
    this.paykit = opts.pkgPath ?? paykitPath(this.namespace);
    this.demoStore = demoStorePath(this.namespace);
    this.fetchImpl = opts.fetch ?? fetch;
  }

  async abciQuery(path: string, data: string): Promise<string> {
    const res = await this.fetchImpl(this.rpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "abci_query",
        params: { path, data: b64encode(data), height: "0", prove: false },
      }),
    });
    if (!res.ok) {
      throw new Error(`abci_query http ${res.status}`);
    }
    const body = (await res.json()) as AbciResponse;
    if (body.error) {
      throw new Error(body.error.message ?? "abci_query failed");
    }
    const base = body.result?.response?.ResponseBase;
    if (!base) {
      throw new Error("abci_query: empty response");
    }
    if (base.Error) {
      const log = base.Log ?? "";
      const line = log.split("\n").find((row) => row.includes("Msg Traces") === false && row.startsWith("    0")) ?? log;
      throw new Error(line.trim() || "abci_query error");
    }
    if (!base.Data) {
      return "";
    }
    return b64decode(base.Data);
  }

  async hasReceipt(name: string, nonce: string, amount: bigint | number, denom: string, receiver: string): Promise<boolean> {
    const expr = `${this.paykit}.HasReceipt(${goQuote(name)},${goQuote(nonce)},${amount},${goQuote(denom)},address(${goQuote(receiver)}))`;
    const printed = parseQEval(await this.abciQuery("vm/qeval", expr));
    const first = printed[0];
    if (!first) {
      throw new Error("qeval: empty HasReceipt");
    }
    return asBool(first);
  }

  async getReceipt(
    name: string,
    nonce: string,
    amount: bigint | number,
    denom: string,
    receiver: string,
  ): Promise<ReceiptInfo | null> {
    const expr = `${this.paykit}.GetReceipt(${goQuote(name)},${goQuote(nonce)},${amount},${goQuote(denom)},address(${goQuote(receiver)}))`;
    const printed = parseQEval(await this.abciQuery("vm/qeval", expr));
    const found = printed[1];
    if (!found || !asBool(found)) {
      return null;
    }
    const head = printed[0];
    if (!head) {
      throw new Error("qeval: empty GetReceipt");
    }
    return receiptFrom(head);
  }

  async getRegistry(name: string): Promise<RegistryInfo | null> {
    const expr = `${this.paykit}.GetRegistry(${goQuote(name)})`;
    const printed = parseQEval(await this.abciQuery("vm/qeval", expr));
    const found = printed[1];
    if (!found || !asBool(found)) {
      return null;
    }
    const head = printed[0];
    if (!head) {
      throw new Error("qeval: empty GetRegistry");
    }
    return registryFrom(head);
  }

  /** `vm/qrender`. `realm` is `paykit` or `demo`. `path` is the Render argument. */
  async render(path = "", realm: "paykit" | "demo" = "paykit"): Promise<string> {
    const pkg = realm === "demo" ? this.demoStore : this.paykit;
    return this.abciQuery("vm/qrender", `${pkg}:${path}`);
  }
}
