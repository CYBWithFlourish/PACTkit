#!/usr/bin/env bash
# Print the demo_store pay-then-claim sequence.
# Broadcast when PACT_BROADCAST=1, KEY_NAME is set, and STORE_ADDR is set.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

NS="$(tr -d '[:space:]' < .pact-ns)"
CHAIN_ID="${CHAIN_ID:-onyx-1}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
GAS_FEE="${GAS_FEE:-1000000ugnot}"
GAS_WANTED="${GAS_WANTED:-10000000}"
MAX_DEPOSIT="${MAX_DEPOSIT:-1000000ugnot}"
KEY_NAME="${KEY_NAME:-<key>}"
STORE_ADDR="${STORE_ADDR:-<store>}"
DEMO="gno.land/r/${NS}/pact/demo_store"
PAYKIT="gno.land/r/${NS}/pact/paykit"

flags=(
  -gas-fee "$GAS_FEE"
  -gas-wanted "$GAS_WANTED"
  -max-deposit "$MAX_DEPOSIT"
  -chainid "$CHAIN_ID"
  -remote "$REMOTE"
)

echo "# store address"
echo "gnokey query vm/qeval -data \"${DEMO}.StoreAddress()\" -remote \"${REMOTE}\""
echo

echo "# 1. Setup once"
echo "gnokey maketx call ${flags[*]} -pkgpath \"${DEMO}\" -func Setup -args 1000000 ${KEY_NAME}"
echo

echo "# 2. Pay for tea (exact -send)"
echo "gnokey maketx call ${flags[*]} -pkgpath \"${PAYKIT}\" -func PayRegistry -args demo_store -args tea-order0001 -args 1000000 -args ugnot -args ${STORE_ADDR} -send 1000000ugnot ${KEY_NAME}"
echo

echo "# 3. Claim tea"
echo "gnokey maketx call ${flags[*]} -pkgpath \"${DEMO}\" -func Claim -args tea -args tea-order0001 ${KEY_NAME}"
echo

echo "# 4. Read the receipt"
echo "gnokey query vm/qrender -data \"${DEMO}:\" -remote \"${REMOTE}\""

if [[ "${PACT_BROADCAST:-}" != "1" ]]; then
  echo
  echo "# set PACT_BROADCAST=1, KEY_NAME, and STORE_ADDR to broadcast"
  exit 0
fi

if [[ "$KEY_NAME" == "<key>" || "$STORE_ADDR" == "<store>" ]]; then
  echo "PACT_BROADCAST=1 requires KEY_NAME and STORE_ADDR" >&2
  exit 2
fi

gnokey maketx call "${flags[@]}" \
  -pkgpath "$DEMO" \
  -func Setup \
  -args 1000000 \
  "$KEY_NAME"

gnokey maketx call "${flags[@]}" \
  -pkgpath "$PAYKIT" \
  -func PayRegistry \
  -args demo_store \
  -args tea-order0001 \
  -args 1000000 \
  -args ugnot \
  -args "$STORE_ADDR" \
  -send 1000000ugnot \
  "$KEY_NAME"

gnokey maketx call "${flags[@]}" \
  -pkgpath "$DEMO" \
  -func Claim \
  -args tea \
  -args tea-order0001 \
  "$KEY_NAME"
