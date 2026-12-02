#!/usr/bin/env bash
# Replaces the vendored exact/ with another commit of github.com/expo/exact
# and records it in EXACT_PIN. Exact is pre-1.0 and changes daily: after this,
# run `bun exact.mjs update`, `contract migrate` and the tests in launcher/,
# and the mac workflow with tests, before committing.
#   scripts/update-exact.sh <commit>      (default: the newest main)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
want="${1:-main}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git clone -q --filter=blob:none https://github.com/expo/exact.git "$tmp/exact"
sha="$(git -C "$tmp/exact" rev-parse "$want")"
rm -rf "$root/exact"
mkdir "$root/exact"
git -C "$tmp/exact" archive "$sha" | tar -x -C "$root/exact"
echo "$sha" >"$root/EXACT_PIN"
echo "exact/ is now $sha. Next, in launcher/: bun exact.mjs update; bun exact.mjs contract migrate app.contract; bun exact.mjs lock; then the tests."
