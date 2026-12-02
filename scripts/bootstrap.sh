#!/usr/bin/env bash
# Prepares this checkout to build the launcher: Bun 1.4.2, Exact's pinned
# toolchains (exact setup), and a first Contract compile. Safe to run again:
# each part is skipped when already done. Writes .bootstrap/log.txt, and
# .bootstrap/done (holding the Exact pin) when everything succeeded.
set -uo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
state="$root/.bootstrap"
mkdir -p "$state"
rm -f "$state/done" "$state/failed"
log="$state/log.txt"
# On CI the output stays on the console; in a cloud session it goes to the log.
[ -n "${CI:-}" ] || exec >>"$log" 2>&1
echo "=== bootstrap $(date -u +%FT%TZ) pin $(cat "$root/EXACT_PIN")"

export EXACT_FEEDBACK=0
fail() { echo "FAILED: $*"; echo "$*" >"$state/failed"; exit 1; }
step() { echo; echo "--- $*"; }

# Linux packages the Linux host links against (the environment's setup script
# installs them as root; this is the fallback when it did not).
if [ "$(uname)" = Linux ] && ! pkg-config --exists libinput wayland-client xkbcommon 2>/dev/null; then
  step "apt packages"
  SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo -n"
  $SUDO apt-get update -q && $SUDO apt-get install -y --no-install-recommends \
    pkg-config clang libudev-dev libinput-dev libdrm-dev libgbm-dev \
    libxkbcommon-dev libfontconfig1-dev libfreetype-dev libwayland-dev \
    || echo "warning: apt packages not installed; the Linux host build will fail"
fi

# Bun 1.4.2 in ~/.bun-1.4.2, where every exact.mjs looks first.
BUN_DIR="$HOME/.bun-1.4.2/bin"
if [ "$("$BUN_DIR/bun" --version 2>/dev/null)" != 1.4.2 ]; then
  step "bun 1.4.2"
  case "$(uname)-$(uname -m)" in
    Linux-x86_64) asset=bun-linux-x64 ;;
    Linux-aarch64) asset=bun-linux-aarch64 ;;
    Darwin-arm64) asset=bun-darwin-aarch64 ;;
    *) fail "no Bun build for $(uname)-$(uname -m)" ;;
  esac
  tmp="$(mktemp -d)"
  if curl -fsSL -o "$tmp/bun.zip" "https://github.com/oven-sh/bun/releases/download/bun-v1.4.2/$asset.zip" \
     && unzip -q -o "$tmp/bun.zip" -d "$tmp"; then
    mkdir -p "$BUN_DIR" && mv "$tmp/$asset/bun" "$BUN_DIR/bun"
  else
    echo "GitHub release download failed; trying bun.sh"
    curl -fsSL https://bun.sh/install | BUN_INSTALL="$HOME/.bun-1.4.2" bash -s bun-v1.4.2 || fail "could not install Bun 1.4.2"
  fi
  rm -rf "$tmp"
fi
export PATH="$BUN_DIR:$HOME/.cargo/bin:$PATH"
bun --version

# A browser for the web host's tests: the machine's own Chrome when it has one.
for c in "${CHROME:-}" /usr/bin/google-chrome "${CHROME_PATH:-}"; do
  if [ -n "$c" ] && [ -x "$c" ]; then export CHROME="$c"; echo "CHROME=$c"; break; fi
done

cd "$root/exact" || fail "no exact/ folder"
step "exact: bun install"
bun install --frozen-lockfile || fail "bun install in exact/"

step "exact setup"
bun scripts/exact.mjs setup || fail "exact setup"

step "exact setup --platform web"
bun scripts/exact.mjs setup --platform web || echo "warning: web setup failed; test web and verify will not run"

cd "$root/launcher" || fail "no launcher/ folder"
step "launcher: checkout link and first compile"
bun exact.mjs --help >/dev/null
# The app's @exact/* packages, by path through .exact/checkout (made just above).
bun install --frozen-lockfile || fail "launcher bun install"
bun exact.mjs contract build app.contract --json --errors-only || fail "contract build"

if [ "$(uname)" = Linux ]; then
  step "launcher: Linux host build"
  bun exact.mjs linux || echo "warning: Linux host build failed; test linux will not run"
fi

cat "$root/EXACT_PIN" >"$state/done"
echo; echo "=== bootstrap done $(date -u +%FT%TZ)"
df -h "$root" | tail -1
