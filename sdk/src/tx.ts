import { canonical, type PolicySpec } from "./policy.ts";
import { formatCoin, formatUgnot } from "./payment.ts";
import { paykitPath } from "./paths.ts";
import { asInt64, asPositiveInt64, dec, type IntLike } from "./int.ts";

export interface CallMsg {
  type: "/vm.m_call";
  value: {
    caller: string;
    send: string;
    pkg_path: string;
    func: string;
    args: string[];
  };
}

export interface MsgOpts {
  caller?: string;
  namespace?: string;
  pkgPath?: string;
}

function msg(func: string, args: string[], send: string, opts: MsgOpts = {}): CallMsg {
  return {
    type: "/vm.m_call",
    value: {
      caller: opts.caller ?? "",
      send,
      pkg_path: opts.pkgPath ?? paykitPath(opts.namespace),
      func,
      args,
    },
  };
}

function boolArg(value: boolean): string {
  return value ? "true" : "false";
}

export function createRegistryMsg(name: string, custody: boolean, expiryBlocks: IntLike, opts?: MsgOpts): CallMsg {
  const expiry = asInt64(expiryBlocks, "expiryBlocks");
  if (expiry < 0n) {
    throw new Error("paykit: bad expiry");
  }
  return msg("CreateRegistry", [name, boolArg(custody), dec(expiry)], "", opts);
}

export function setPolicyMsg(name: string, spec: PolicySpec | string, opts?: MsgOpts): CallMsg {
  const text = typeof spec === "string" ? spec : canonical(spec);
  if (text.length === 0) {
    throw new Error("paykit: bad spec");
  }
  return msg("SetPolicy", [name, text], "", opts);
}

export function clearPolicyMsg(name: string, opts?: MsgOpts): CallMsg {
  return msg("ClearPolicy", [name], "", opts);
}

export function setPausedMsg(name: string, paused: boolean, opts?: MsgOpts): CallMsg {
  return msg("SetPaused", [name, boolArg(paused)], "", opts);
}

export function payRegistryMsg(
  name: string,
  nonce: string,
  amount: IntLike,
  denom: string,
  receiver: string,
  opts?: MsgOpts,
): CallMsg {
  const n = asPositiveInt64(amount, "amount");
  return msg("PayRegistry", [name, nonce, dec(n), denom, receiver], formatCoin(n, denom), opts);
}

export function payEphemeralMsg(nonce: string, amount: IntLike, denom: string, receiver: string, opts?: MsgOpts): CallMsg {
  const n = asPositiveInt64(amount, "amount");
  return msg("PayEphemeral", [nonce, dec(n), denom, receiver], formatCoin(n, denom), opts);
}

export function withdrawMsg(name: string, denom: string, amount: IntLike, to: string, opts?: MsgOpts): CallMsg {
  const n = asPositiveInt64(amount, "amount");
  return msg("Withdraw", [name, denom, dec(n), to], "", opts);
}

export function pruneMsg(name: string, maxN: IntLike, opts?: MsgOpts): CallMsg {
  const n = asInt64(maxN, "maxN");
  if (n < 1n || n > 50n) {
    throw new Error("paykit: bad prune limit");
  }
  return msg("Prune", [name, dec(n)], "", opts);
}

export function proposeAdminMsg(name: string, next: string, opts?: MsgOpts): CallMsg {
  return msg("ProposeAdmin", [name, next], "", opts);
}

export function acceptAdminMsg(name: string, opts?: MsgOpts): CallMsg {
  return msg("AcceptAdmin", [name], "", opts);
}

export function ugnotSend(amount: IntLike): string {
  return formatUgnot(amount);
}
