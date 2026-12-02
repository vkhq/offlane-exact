# Offlane on Exact (experiment)

An experiment: rebuild Offlane's launcher as a native Mac app on Exact
(github.com/expo/exact), starting **without Offlane's tools**. All coding
happens in Claude Code cloud sessions. Nothing runs an agent on the owner's
Mac. The owner tests the macOS app built by CI.

## Layout

| Path | What |
|---|---|
| `launcher/` | The Exact app: `app.contract` (view), `app.ts` (data), `app.test.contract` (tests), `app.json`, later `modules/apple/*.swift` |
| `exact/` | Exact itself, vendored at the commit in `EXACT_PIN`. **Never edit.** Change it only with `scripts/update-exact.sh` |
| `reference/offlane-launcher/` | Offlane's Electron launcher (main, renderer, shared), read-only. It is the behaviour to re-create, not code to import |
| `docs/plan/launcher-plan.md` | **This** project's plan: steps E0.1 onwards, with what "done" means |
| `scripts/` | `bootstrap.sh` (toolchains), `session-start.sh` (hook), `get-mac-build.sh` (owner's), `update-exact.sh` |
| `.github/workflows/` | `mac.yml` builds, tests (on request) and uploads the .app |

## Before building anything

The SessionStart hook starts `scripts/bootstrap.sh` in the background. Wait until
`.bootstrap/done` exists, checking every few minutes with a single `ls`. Don't poll
in a tight loop. If `.bootstrap/failed` appears, read the end of `.bootstrap/log.txt`,
fix what you can (a missing package, a proxy refusal), and rerun
`bash scripts/bootstrap.sh`. If a download is blocked by the network, say exactly
which host. The owner then allows it in the environment.

Use Bun 1.4.2 from `~/.bun-1.4.2/bin` (the hook puts it on PATH). Run everything
from `launcher/` with `bun exact.mjs …`.

## Learning Exact

`launcher/AGENTS.md` (generated) and `exact/docs/start-here.md` are the required
reading. `bun exact.mjs contract vocab <name>` and `bun exact.mjs docs <words>`
answer most questions. These are especially relevant:

- `exact/docs/recipes/`: `floating-window`, `second-window`, `settings-window`,
  `window-bounds`, `keyboard-and-focus`, `native-module`, `files-and-grants`,
  `drag-in`, `drag-out`, `persisted-setting`, `permissions`
- `exact/packages/`: `global-shortcuts`, `login-item`, `clipboard`,
  `child-process`, `notifications`, `dock`, `window-management`
- `exact/docs/reference.md`: "Child processes", "Documents the person chose",
  "Files dropped or pasted", "What a data module can use"
- `exact/docs/contract-grammar.md`: "Keys" (menu bar, status item, Dock menu),
  "Host commands" (`hideWindow`, `focus`, window commands)

## What you can check here, and what only the Mac can

**The app targets macOS only.** Don't build, test, fix or add anything for
Exact's Linux, Windows, iOS or Android hosts. The cloud machine runs Linux, but
it cannot build or run the macOS app, so it checks what it can:

- **Here:** `bun exact.mjs contract build app.contract --json --errors-only`,
  and `bun exact.mjs test web` plus `bun exact.mjs agent web "…" "screenshot .exact/x.png"`
  for the parts that don't depend on the Mac. The web host is only a quick test
  bench here, not a target: never change the app for the web's sake. Mac-only
  features (panel window, global shortcut, status item, login item, Swift
  modules) answer "unsupported" on the web. Write their tests as
  `test "…" on macos`, which the Mac build runs.
- **On the Mac, through CI:** push the branch, then
  `gh workflow run mac.yml --ref <branch> -f tests=true`. Watch it with
  `gh run list --workflow mac.yml --branch <branch> --limit 1` and
  `gh run view <id> --log-failed` (REST only; `gh pr`/`gh issue` don't work here).
  The run compiles the Swift, runs `test macos` and uploads the .app. It takes
  about an hour cold and less with its cache, so run it once per batch, plus once per fix.
- **Only the owner:** anything that needs a person at the Mac (pressing the hotkey
  over other apps, Accessibility permission, pasting into other apps, login).
  Add each to the "Owner checks" list at the end of the plan. Don't stop to ask.

## Rules

- Work on the branch the session gives you. Commit after each step with a plain
  message saying what now works. The last commit of a batch is
  "Launcher: batch done". Never push to `main` unless told to.
- No Offlane tools yet (video, audio, images, PDF, text, files). Leave
  tool-related launcher behaviour out, as the plan lists.
- Keep code, comments, identifiers, commit messages and branch names free of
  competing products' names, and of plan step numbers. Plan files may use them.
- Exact is pre-1.0. When something in Exact is missing or broken, look for the
  supported way first (recipe, package, native module, access hatch). Only then
  write a small Swift module. Never patch `exact/`. Note each workaround under
  "Exact findings" in the plan.
- Don't run `bun exact.mjs feedback …`. Feedback stays off (`EXACT_FEEDBACK=0`).
- Pure TypeScript logic from `reference/` (ranking, frecency, query parsing,
  calculator) may be ported into `launcher/` with its unit behaviour kept. Hermes
  has no Node APIs, so take only code that needs none.
