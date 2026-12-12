import type { CallMsg } from "./tx.ts";

export interface GnokeyOpts {
  gasFee?: string;
  gasWanted?: number;
  maxDeposit?: string;
  chainId?: string;
  remote?: string;
  keyName?: string;
}

const DEFAULTS: Required<GnokeyOpts> = {
  gasFee: "1000000ugnot",
  gasWanted: 10000000,
  maxDeposit: "1000000ugnot",
  chainId: "<chain-id>",
  remote: "<rpc>",
  keyName: "<key>",
};

function shQuote(value: string): string {
  if (value.length === 0) {
    return "''";
  }
  if (/^[A-Za-z0-9_./:@+-]+$/.test(value)) {
    return value;
  }
  return `'${value.replaceAll("'", "'\\''")}'`;
}

/** Shell command for `gnokey maketx call` from one Adena call message. */
export function gnokeyCall(message: CallMsg, opts: GnokeyOpts = {}): string {
  const cfg = { ...DEFAULTS, ...opts };
  const v = message.value;
  const lines = [
    "gnokey maketx call",
    `-pkgpath ${shQuote(v.pkg_path)}`,
    `-func ${shQuote(v.func)}`,
    ...v.args.map((arg) => `-args ${shQuote(arg)}`),
  ];
  if (v.send) {
    lines.push(`-send ${shQuote(v.send)}`);
  }
  lines.push(
    `-gas-fee ${shQuote(cfg.gasFee)}`,
    `-gas-wanted ${cfg.gasWanted}`,
    `-max-deposit ${shQuote(cfg.maxDeposit)}`,
    `-chainid ${shQuote(cfg.chainId)}`,
    `-remote ${shQuote(cfg.remote)}`,
    shQuote(cfg.keyName),
  );
  return lines.join(" \\\n  ");
}
