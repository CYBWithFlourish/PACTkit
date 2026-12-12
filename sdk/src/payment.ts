import { asPositiveInt64, dec, type IntLike } from "./int.ts";

const NONCE = /^[A-Za-z0-9_-]{8,64}$/;
const DENOM = /^[a-z][a-z0-9]{0,15}$/;
const ADDR = /^g1[0-9a-z]{10,88}$/;

/** UUIDv4. Length 36, charset fits a paykit nonce. */
export function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** `nonce|amount|denom|receiver`, the paykit `PaymentKey`. */
export function buildPaymentKey(nonce: string, amount: IntLike, coin: string, receiver: string): string {
  if (!NONCE.test(nonce)) {
    throw new Error("paykit: bad nonce");
  }
  const n = asPositiveInt64(amount, "amount");
  if (!DENOM.test(coin) || !ADDR.test(receiver)) {
    throw new Error("paykit: bad args");
  }
  return `${nonce}|${dec(n)}|${coin}|${receiver}`;
}

/** Exact coin string used by `-send` and Adena `send`. `1000` + `ugnot` is `1000ugnot`. */
export function formatCoin(amount: IntLike, coin = "ugnot"): string {
  const n = asPositiveInt64(amount, "amount");
  if (!DENOM.test(coin)) {
    throw new Error("paykit: bad denom");
  }
  return `${dec(n)}${coin}`;
}

export function formatUgnot(amount: IntLike): string {
  return formatCoin(amount, "ugnot");
}
