#!/usr/bin/env bash
# SessionStart hook. In a cloud session, starts scripts/bootstrap.sh in the
# background unless it already finished for this Exact pin. Locally it does
# nothing: this project is built in the cloud and on CI, not on the Mac.
[ "${CLAUDE_CODE_REMOTE:-}" = true ] || exit 0

root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
state="$root/.bootstrap"

if [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  {
    echo 'export EXACT_FEEDBACK=0'
    echo 'export PATH="$HOME/.bun-1.4.2/bin:$HOME/.cargo/bin:$PATH"'
    [ -x /usr/bin/google-chrome ] && echo 'export CHROME=/usr/bin/google-chrome'
  } >>"$CLAUDE_ENV_FILE"
fi

if [ -f "$state/done" ] && [ "$(cat "$state/done")" = "$(cat "$root/EXACT_PIN")" ]; then
  echo "Bootstrap: ready (.bootstrap/done)."
  exit 0
fi
if pgrep -f "scripts/bootstrap.sh" >/dev/null; then
  echo "Bootstrap: already running. Wait for .bootstrap/done (log: .bootstrap/log.txt)."
  exit 0
fi
mkdir -p "$state"
nohup bash "$root/scripts/bootstrap.sh" >/dev/null 2>&1 &
echo "Bootstrap: started in the background (about 20-40 minutes the first time). Wait for .bootstrap/done before building; .bootstrap/failed names a failure; log: .bootstrap/log.txt."
