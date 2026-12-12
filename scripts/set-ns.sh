#!/usr/bin/env bash
# Rewrite the placeholder namespace in module paths, imports, and docs.
# Usage: scripts/set-ns.sh <namespace>
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "usage: scripts/set-ns.sh <namespace>" >&2
  exit 2
fi

NEW="$1"
if [[ ! "$NEW" =~ ^[a-z0-9_]{1,40}$ && ! "$NEW" =~ ^g1[a-z0-9]{10,80}$ ]]; then
  echo "namespace must match ^[a-z0-9_]{1,40}$ or ^g1[a-z0-9]{10,80}$" >&2
  exit 2
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OLD="$(tr -d '[:space:]' < "$ROOT/.pact-ns")"
if [[ -z "$OLD" ]]; then
  echo ".pact-ns is empty" >&2
  exit 2
fi
if [[ "$OLD" == "$NEW" ]]; then
  echo "namespace already ${NEW}"
  exit 0
fi
if [[ "$NEW" == *"$OLD"* ]]; then
  echo "refusing to replace ${OLD} with a string that contains it" >&2
  exit 2
fi

while IFS= read -r -d '' file; do
  if grep -q "$OLD" "$file"; then
    sed -i "s#${OLD}#${NEW}#g" "$file"
  fi
done < <(find "$ROOT" -type f \
  ! -path '*/.git/*' \
  ! -path '*/node_modules/*' \
  \( -name '*.gno' -o -name '*.md' -o -name '*.toml' -o -name '*.sh' \
     -o -name '*.ts' -o -name '*.tsx' -o -name 'Makefile' -o -name '.env.example' -o -name '.pact-ns' \) \
  -print0)

if [[ -d "$ROOT/p/$OLD" ]]; then
  mkdir -p "$ROOT/p"
  mv "$ROOT/p/$OLD" "$ROOT/p/$NEW"
fi
if [[ -d "$ROOT/r/$OLD" ]]; then
  mkdir -p "$ROOT/r"
  mv "$ROOT/r/$OLD" "$ROOT/r/$NEW"
fi

printf '%s\n' "$NEW" > "$ROOT/.pact-ns"
echo "namespace set to ${NEW}"
