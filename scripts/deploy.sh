#!/usr/bin/env bash
# Deploy policy, then paykit, then demo_store. Poll GPAS between them.
# Usage: scripts/deploy.sh testnet|mainnet
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

TARGET="${1:-}"
if [[ "$TARGET" != "testnet" && "$TARGET" != "mainnet" ]]; then
  echo "usage: scripts/deploy.sh testnet|mainnet" >&2
  exit 2
fi

NS="$(tr -d '[:space:]' < .pact-ns)"
if [[ "$TARGET" == "mainnet" ]]; then
  # Mainnet endpoints are fixed here so a testnet .env cannot redirect them.
  CHAIN_ID="${MAINNET_CHAIN_ID:-gnoland-1}"
  REMOTE="${MAINNET_REMOTE:-https://rpc.gno.land:443}"
else
  CHAIN_ID="${CHAIN_ID:-onyx-1}"
  REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
fi

: "${KEY_NAME:?set KEY_NAME to the gnokey key that owns the namespace}"
# 100M gas. 100000ugnot is 0.1 GNOT, which pays for that limit at 1ugnot/1000 gas.
GAS_FEE="${GAS_FEE:-100000ugnot}"
GAS_WANTED="${GAS_WANTED:-100000000}"
MAX_DEPOSIT="${MAX_DEPOSIT:-200000ugnot}"

add_one() {
  local path="$1"
  local dir="$2"
  echo "addpkg ${path}"
  gnokey maketx addpkg \
    -pkgpath "$path" \
    -pkgdir "$dir" \
    -gas-fee "$GAS_FEE" \
    -gas-wanted "$GAS_WANTED" \
    -max-deposit "$MAX_DEPOSIT" \
    -chainid "$CHAIN_ID" \
    -remote "$REMOTE" \
    "$KEY_NAME"
}

poll_one() {
  local path="$1"
  local i
  for i in $(seq 1 60); do
    if gnokey query vm/qeval -data "${path}.KitVersion()" -remote "$REMOTE" 2>/dev/null | grep -q '1'; then
      echo "enabled ${path}"
      return 0
    fi
    echo "waiting for GPAS: ${path} (${i}/60)"
    sleep 3
  done
  echo "GPAS did not enable ${path}" >&2
  return 1
}

POLICY="gno.land/p/${NS}/pact/policy"
PAYKIT="gno.land/r/${NS}/pact/paykit"
DEMO="gno.land/r/${NS}/pact/demo_store"

add_one "$POLICY" "p/${NS}/pact/policy"
poll_one "$POLICY"
add_one "$PAYKIT" "r/${NS}/pact/paykit"
poll_one "$PAYKIT"
add_one "$DEMO" "r/${NS}/pact/demo_store"
poll_one "$DEMO"

echo "deployed ${POLICY}"
echo "deployed ${PAYKIT}"
echo "deployed ${DEMO}"
