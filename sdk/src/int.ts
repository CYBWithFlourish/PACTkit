const MIN_INT64 = -9223372036854775808n;
const MAX_INT64 = 9223372036854775807n;

export type IntLike = bigint | number;

export function asInt(value: IntLike, label: string): bigint {
  if (typeof value === "bigint") {
    return value;
  }
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be an integer`);
  }
  return BigInt(value);
}

export function asInt64(value: IntLike, label: string): bigint {
  const n = asInt(value, label);
  if (n < MIN_INT64 || n > MAX_INT64) {
    throw new Error(`${label} exceeds int64`);
  }
  return n;
}

export function asPositiveInt64(value: IntLike, label: string): bigint {
  const n = asInt64(value, label);
  if (n <= 0n) {
    throw new Error(`${label} must be positive`);
  }
  return n;
}

export function dec(value: bigint): string {
  return value.toString(10);
}
