# Launcher on Exact: build plan

Goal: a native macOS launcher (macOS only: no Linux or Windows work), built on Exact, that behaves like Offlane's Electron
launcher (`reference/offlane-launcher/`), **without Offlane's tools**. Each step is
small, ends with tests, and is verified as far as the cloud can. The Mac build runs
on CI once per batch.

Left out (needs the tools, or comes later): opening or running tools, files held
for tools, dropping files to run a tool, job cards and run progress, quick
conversions, Download Video from a copied link, recent outputs, "Back" to a
tool's page, AI.

Each step lists **Build**, then **Done when**. `[mac]` marks checks only the CI
Mac build can make. `[owner]` marks checks for the owner's hands, which go to
"Owner checks" below.

## Batches

| Batch | Steps |
|---|---|
| 1 | E0.1–E0.5 (foundations and the riskiest unknowns) |
| 2 | E1.0 (batch 1's failed owner check), then E1.1–E1.4 (search core) |
| 3 | E2.1–E2.3, E3.1–E3.3 (actions, settings, apps) |
| 4 | E4.1–E4.3, E5.1–E5.4 (files, views) |
| 5 | E6.1–E6.2, E7.1–E7.3 (background, clipboard history) |
| 6 | E8.1–E8.3, E9.1–E9.2 (native: paste and selection, snippets and scripts) |

Run one batch per session, in order. After each, the owner tests the Mac build.

## E0: Foundations

- [x] **E0.1 Bootstrap and a green Mac build.** Wait for the bootstrap. Set `app.json`'s
name ("Offlane Launcher"), keep the bundle id. Make the window a plain
search-field screen in place of the starter's.
Done when: `contract build` is clean, `test web` passes, and the
`mac` workflow is green with an artifact. [mac]

- [x] **E0.2 Panel window spike.** Find out how to show a floating, non-activating panel
(over full-screen apps, on every Space) from app code, not only from a link
press: `windowKind="panel"`, `second-window`, `floating-window`, window commands.
Write what works, and what doesn't, under "Exact findings". If Exact can't do
it, decide between (a) the app's main window styled as a panel (always on top,
`hideWindow()` on blur) and (b) an access hatch on the window. Pick the option
closest to Offlane's panel (`reference/offlane-launcher/main/window.ts`).
Done when: the chosen panel opens and hides from an action, with a test
`on macos`. [mac] Owner: floats over a full-screen app, on another Space. [owner]

- [x] **E0.3 Global hotkey.** `@exact/global-shortcuts`, default ⌃Space (⌥Space until
batch 2's follow-up), toggles the
panel. Esc hides it, and so does clicking another app.
Done when: an agent `tap` of the shortcut shows it, and a second hides it
(`on macos`). [mac] Owner: works from inside other apps. [owner]

- [x] **E0.4 Menu bar and keep running.** A status item opens the panel, with a menu
holding Open Launcher, Settings… and Quit. Use `keepRunning`. The app has no
Dock icon if Exact allows it (`LSUIElement`/activation policy); record the answer.
Done when: the menu items work under the agent. [mac]

- [x] **E0.5 Look.** A search field on top, a results list below, a footer showing the
selected row's action and ⌘K. Use the system's materials and colours (no
literal colours), and follow `reference/offlane-launcher/renderer/launcher.css`
for sizes. Light and dark both work.
Done when: web screenshots look right. Mac screenshot: CI
`agent macos "screenshot …"` uploaded with the run, if possible. [mac]

## E1: Search core

- [x] **E1.0 Fix the status menu (owner check failed).** On the owner's Mac (build from
run 46845829997), the status menu's Settings… or Quit Offlane Launcher did not
work; the report does not say which, so check and fix both. Likely causes: the
app is an accessory, so a window it opens isn't brought forward and Settings may
open behind the frontmost app (the Mac test hides this with `prefer has-focus
true`); the Settings window runs the same root view, so it may also get its own
status item, hotkey or blur-hide; Quit is the host's own item, so check how it
meets `keepRunning`. Fix through the supported way first (recipes
`settings-window`, `keyboard-and-focus`; a window hatch if needed).
Done when: `on macos` tests open Settings from the status menu without
`prefer has-focus true` and find its window in front with focus, and Quit ends
the app. [mac] Owner: both menu items work from inside another app. [owner]

  Not yet on the Mac: **Open Settings from the panel** (its row, by ↵) hides the
  panel but opens no window; see "Open Settings from the panel" under Exact
  findings. The status menu's Settings… works.

- [x] **E1.1 Items and providers.** The item shape (id, title, subtitle, icon, kind,
keywords, actions), plus a provider interface in `app.ts`. Built-in commands:
Open Settings, Quit, About.

- [x] **E1.2 Ranking.** Port `shared/rank.ts`, `normalize.ts`, `query.ts` and
`frecency.ts`, keeping their test cases as `app.test.contract` tests or as a
`bun test` file beside `app.ts`. fuzzysort is pure JS: check that it runs on Hermes.

- [x] **E1.3 Keyboard.** ↑/↓ and ⌃N/⌃P move the selection, ↵ runs it, ⌘1–⌘9 run a row,
and typing always goes to the field. Follow `reference/.../renderer/keys.ts`.

- [x] **E1.4 Store.** SQLite (`sqlite.open app:/data/launcher.db`) for usage and
settings. Empty-query suggestions come from frecency (`shared/suggestions.ts`).
Done when (E1): tests cover ranking order, keys and suggestions, on web and in the Mac build.

## E2: Actions and settings

**E2.1 Action panel.** ⌘K lists the selected row's actions, each with its shortcut
(`shared/actionPanel.ts`).

**E2.2 Settings window.** Its own window, opened from the menu and with ⌘,
(`settings-window` recipe). It holds the hotkey recorder (`checkGlobalShortcut`)
and Open at Login (E6.1).

**E2.3 Aliases and per-item hotkeys** (`shared/bindings.ts`).

## E3: Apps

**E3.1 App index.** List `.app` bundles in /Applications, /System/Applications and
~/Applications (`fs.read` native lines), with names from Info.plist where they
can be read. Refresh on demand.

**E3.2 Icons.** A Swift module (`modules/apple/`) renders each app's icon to a
PNG in `app:/cache/icons/` (NSWorkspace). Rows show it.

**E3.3 Launch.** Open an app (Swift NSWorkspace, or `process.spawn /usr/bin/open`).
Done when: tests use a fake app folder, and on the Mac a test opens a system app. [mac]

## E4: Files

**E4.1 File search.** Spotlight through `/usr/bin/mdfind` (`@exact/child-process`),
debounced and cancelled when the query changes (`main/providers/files.ts`).

**E4.2 File actions.** Open, Reveal in Finder, Copy Path, Quick Look
(`qlmanage -p` or Swift), Move to Trash with confirmation.

**E4.3 Finder selection.** Show the current Finder selection as items (AppleScript
through `osascript`, as `main/launcher/finder.ts` does). [owner]

## E5: Views and quick wins

**E5.1 View stack.** Push and pop list, detail and form views inside the panel
(`renderer/views/`).

**E5.2 Calculator.** Maths, units, times and dates (`shared/calc/`). mathjs on
Hermes: check it. The result row copies the answer.

**E5.3 Quicklinks** with the template engine (`shared/quicklinks*.ts`,
`template.ts`).

**E5.4 System commands.** Sleep, Lock, Empty Trash, Restart and so on, each
confirmed (`shared/systemCommands.ts`). [owner]

## E6: Background

**E6.1 Open at Login** (`@exact/login-item`). [owner]

**E6.2 Timers** with notifications (`shared/timers.ts`, `@exact/notifications`).
Check that a timer firing while the panel is hidden still notifies: Exact's
wake rules may differ from Electron's. [owner]

## E7: Clipboard history (opt-in)

**E7.1 Watcher.** A Swift module polls `NSPasteboard.changeCount` and skips
concealed and transient types, as `main/launcher/features/clipboard/` does.

**E7.2 Store.** Encrypted SQLite rows: AES-GCM through `crypto.subtle`, with the
key kept by `secret.keep`. Retention follows the settings.

**E7.3 View.** Search, preview, paste and copy, plus delete and clear.

## E8: Native

**E8.1 Frontmost app and window** (Swift, from `native_modules/launcher_native.mm`).

**E8.2 Paste into the previous app.** Hide, reactivate the previous app, and post
⌘V. This needs Accessibility, so add a permission row that opens System Settings.
[owner]

**E8.3 Selected text** through AX, with a ⌘C fallback (`main/launcher/selection.ts`).
[owner]

## E9: Snippets and scripts

**E9.1 Snippets**: insert with placeholders (`shared/snippets.ts`).

**E9.2 Script commands**: run the user's scripts from a chosen folder through
`@exact/child-process`, with their metadata (`shared/scripts.ts`).

---

## Exact findings

(Each batch adds what Exact could and couldn't do, and every workaround.)

- Setup, 2 Dec 2026: Exact's Mac host needs Xcode 27 (macOS 27 SDK, Swift 6.4).
  Xcode 26.x fails in `ExactDragOut/DragRich.swift`, so `mac.yml` runs on GitHub's
  `xcode-27` image. A cold Mac run takes about 38 minutes: bootstrap, `test macos`,
  then an ad-hoc-signed release .app of about 10 MB. A cold Linux bootstrap takes
  about 32 minutes and uses about 9.5 GB (toolchains plus both `target/` folders).
  The starter app's tests passed on web, Linux and macOS. (On 2 Dec the owner
  narrowed the app to macOS only: the Linux host and its CI were removed.)

Batch 1 (E0.1–E0.5), 2 Dec 2026. Mac run 46845829997 green: 5 tests on every host
plus 5 `on macos`, screenshots uploaded, .app built.

- **Panel (E0.2).** `windowKind="panel"` (the HUD route panel) opens only from a
  lowered `#panel` link press, so no action, hotkey or status item can open it.
  Chose option (a)+(b): the main window is the panel. `activationPolicy:
  "accessory"`, `keepRunning: true`, `setWindowAlwaysOnTop(true)` (.floating),
  `focus()` / `hideWindow()` to show and hide, and a window access hatch
  (`modules/apple/WindowHatch.swift`, made with `exact hatch --window`) for what
  Contract can't say: `canJoinAllSpaces`, `fullScreenAuxiliary`, out of window
  cycling and the Window menu, no title bar or traffic lights, not movable,
  centred. It is a normal key window, not a true non-activating panel: showing it
  activates the app. Whether focus goes back to the previous app on hide is an
  owner check.
- **Blur.** `exactPage().hasFocus` going false is the signal; a `task … when mac
  and shown and not page.hasFocus` hides after 1 ms.
- **Visibility under the agent.** On the Mac agent, `page.visibilityState` is
  the driver's substituted value, so `hideWindow()` doesn't change it in tests.
  The app keeps its own `state up` (what it last did to the window), and tests
  check that.
- **Hotkey (E0.3).** `@exact/global-shortcuts` works on macOS (`registered`
  true; `tap listed globalShortcuts "toggle"` fires it). On web and Linux the read
  refuses; it is gated `when mac` with an `else` placeholder, which needs a
  constant `keys`. The package must be installed (`bun install`) or the contract
  fails `contract-use-package`, so `scripts/bootstrap.sh` now runs
  `bun install --frozen-lockfile` in `launcher/`.
- **Status item and Dock (E0.4).** `button -exact-menu="status"` with a
  `popover role="menu"` column is the status item; elsewhere it'd be a plain
  button, so it is inside `if mac`. `activationPolicy: "accessory"` is written as
  `LSUIElement`: no Dock icon, no window at launch, and the host appends
  "Quit Offlane Launcher" to the status menu itself. Settings… needs
  `href="/settings" target="settings"`; without `target` it navigates the main
  window and no Settings window exists.
- **Look (E0.5).** `backgroundMaterial="popover"`, `-exact-tertiary-fill` for the
  selected row, `-exact-secondary-label`, `-exact-tertiary-label`,
  `-exact-separator`; no literal colours. Light and dark checked on web, Linux and
  macOS. The Mac agent's screenshots default to a 420×900 window (`--size`), not
  the app's 750×475; `mac.yml` now passes `--size 750x475`.
- **Warning kept.** `lower-role-keys` on the results listbox: arrow keys come with
  keyboard navigation in the search core batch.

Batch 2 (E1.0–E1.4), 2 Dec 2026, finished in a follow-up session with the ⌃Space
change. Mac runs 46870052323 (batch 2's last) and 46884601052 (the follow-up's
last): 26 `on macos`/shared tests pass, one fails (Open Settings from the panel).

- **Status menu (E1.0): the cause.** Every window's session runs the app's
  hatches and its whole root. So the Settings window got the window hatch
  (no title bar or close button, not movable, `.transient`, on every Space),
  registered the hotkey a second time, rendered the status button as a plain
  button, and Esc hid it. The window hatch now shapes only the main window,
  told apart by the identifier the Mac host gives the app's first window
  (`Exact.MainWindow`, public `NSWindow.identifier`; `ExactWindow` carries no
  window name). Any other window is brought forward with `NSApp.activate()`,
  and when it closes and no other window shows, the accessory app hides so
  focus goes back to the previous app. In Contract, `exactPage().name`
  (`main`, `settings`) gates the panel's parts: `derive panel = mac and
  page.name == "main"`. Settings reads "the hotkey is on" from a `persist`
  state the panel writes, as `persist` state is shared by every window.
- **Quit.** The host's own "Quit Offlane Launcher" calls `NSApp.terminate`;
  `keepRunning` only keeps the app when its window closes, and the quit asks
  each window's `beforeunload` (none here), so nothing in the app holds it.
  A quit waits at most 5 s for native modules' quit work. Not testable under
  the agent (it ends the run): an owner check.
- **Focus under the agent.** `page.hasFocus` is the driver's substituted
  value, and the agent orders windows behind other apps', so no Mac test can
  prove a window is truly in front and key. The tests check that Settings
  opens without `prefer has-focus true` in its own window, with none of the
  panel's parts; being in front is an owner check.
- **Commands from code.** Contract has no action that opens a named window,
  shows the About panel or quits. A `command` element hatch
  (`modules/apple/CommandHatch.swift`) on a hidden `link href="/settings"
  target="settings"` does them: the view sets `data-command` and moves
  `data-runs` on; the hatch then `click()`s the link (Settings), calls
  `orderFrontStandardAboutPanel`, or `NSApp.terminate`. `data-seq` can't be a
  hatch word (the web host writes it). On the web, Open Settings navigates in
  place.
- **Ranking on Hermes.** `search/normalize.ts` checks once for NFKD and
  Unicode property escapes and falls back to a Latin accent table and
  Latin/Greek/Cyrillic word runs. fuzzysort 3.1.0 needs neither. The
  accent and fuzzy tests run on both hosts.
- **Settings stay `persist`.** The hotkey is a `state … persist` (the
  `persisted-setting` recipe, read by both windows); SQLite holds use
  (frecency, affinity). Settings move to SQLite only if they outgrow `persist`.
- **Keys.** The root's `key`/`keyup` handle ↑/↓, ⌃N/⌃P, ↵ and ⌘1–⌘9 while the
  field keeps the focus, so `lower-role-keys` on the listbox is accepted at
  that line. Contract's analyser warns when an action called twice in one
  action could read a value assigned earlier in it; passing the starting
  value (`let typed = query`) silences it honestly.
- **Agent quirks met in Mac CI.** A `tap` on a row whose action calls
  `hideWindow()` ends the drive of that window ("the window closed"); the same
  run by ↵ doesn't, so the Mac tests run rows by keys. Each window has its own
  clock: a `task … after(1, …)` in `main` runs only once `main`'s clock moves,
  so a test moves it before reading the result from Settings' window. The first
  Mac run (46864866670) failed only on these two; ranking with fuzzysort and
  accent folding passed on Hermes.
- **Unit tests.** `bun test search` (29 tests: normalising, scopes, frecency,
  matching, ranking, suggestions, the SQLite store on bun:sqlite) runs here,
  not in Mac CI.


Batch 2 follow-up (default hotkey ⌃Space), 2 Dec 2026.

- **⌃Space.** `globalShortcut(keys="Control+Space")` reports `registered: true`
  on the CI Mac (runs 46874888556 and later), and the hotkey tests pass with it.
  Carbon's `RegisterEventHotKey` fails only on another hot key registration
  (`in-use`), not on a system shortcut, so macOS's "Select the previous input
  source" (⌃Space) can still take the keys first while `registered` is true:
  an owner check. If registration does fail, Settings shows "The hotkey isn't
  available here." (`hotkeyOn`).
- **Moving a kept default.** A `persist` state keeps what an old build stored,
  so changing a default doesn't reach existing installs. A second `persist`
  flag (`hotkeyMoved`) and a `task … when not hotkeyMoved` move a kept
  "Alt+Space" to "Control+Space" once; until the task runs, `derive hotkeyChord`
  already reads ⌃Space, so ⌥Space is never registered. Tests seed the store
  with `stored hotkey "Alt+Space"`.
- **Open Settings from the panel: not possible from a hatch (unsolved).**
  Batch 2's command hatch `click()`s a hidden `link href="/settings"
  target="settings"`. The host refuses it: `ExactElement.click()` acts only on
  a node with a `press` handler (`host/apple/Sources/ExactNativeViews/ElementHatches.swift`,
  `act`), and a link with `press` runs `press` instead of following `href`.
  Tried and failed on the CI Mac, as the logs show: (1) running the app
  menu's ⌘, item: an accessory app's main menu has none; (2) marking the
  status menu's Settings… row with the hatch to run its `NSMenuItem`: a menu
  row's hatch gets no platform object (`platform` is nil). Contract has no
  action that opens a named window. Left for the next batch: ask whether
  Exact can open a `target` window from an action or let a hatch follow a
  link; meanwhile, the Open Settings row could be a real `button
  href="/settings" target="settings"` so a click on it works (↵ would still
  not). `mac.yml`'s screenshot step now also drives this path and prints
  `state logs`.

## Owner checks

(Each batch adds the checks that need the owner at the Mac, as one checklist.)

Batch 1 (app from run 46845829997, artifact `offlane-launcher-macos`):

- [x] Launching shows no Dock icon and no window, only the magnifier in the menu bar.
- [ ] **Failed:** Status menu: Open Launcher shows the panel; Settings… opens a Settings
      window; Quit Offlane Launcher quits.
- [x] The hotkey (then ⌥Space, now ⌃Space) from inside another app shows the
      panel with the cursor in the field; pressed again, it hides it.
- [x] Esc with text clears it; Esc again hides the panel.
- [x] Clicking another app hides the panel.
- [x] After hiding, the app you were in has the focus again.
- [x] The panel shows over a full-screen app, and on another Space.
- [x] It has no title bar or traffic lights, can't be dragged, and is centred.
- [x] Light and dark look right, with the translucent popover material.
- [x] Whether the hotkey (then ⌥Space) clashes with anything on your Mac (input
      sources, other apps). ⌃Space is checked again in batch 2's list.

Owner tested 2 Dec 2026: everything passed except the status menu's Settings… or
Quit (which one wasn't recorded). Fixed first in batch 2 (E1.0).

Batch 2 (app from the next green Mac run, artifact `offlane-launcher-macos`; the
last runs failed one test, so they built no app):

- [ ] Status menu ▸ Settings… from inside another app: the Settings window
      opens in front with focus, with a title bar and close button, and can be
      moved. ⌘W closes it and the app you were in has the focus again.
- [ ] Status menu ▸ Quit Offlane Launcher quits (the magnifier leaves the menu
      bar), within a few seconds.
- [ ] In the panel, typing "settings" and ↵ opens the same Settings window
      (the panel hides first). **Known not to work yet** (Exact findings).
- [ ] "About Offlane Launcher" (↵ on its row) shows the About panel in front.
- [ ] "Quit Offlane Launcher" from the panel quits.
- [ ] ↑/↓, ⌃N/⌃P move the selection; holding ⌘ shows ⌘1–⌘3 on the rows, and
      ⌘2 runs the second row.
- [ ] After using About a few times, an empty search lists it first, also after
      quitting and opening the app again.
- [ ] ⌃Space still toggles the panel while the Settings window is open.
- [ ] ⌃Space (the new default; a kept ⌥Space moves to it) opens the panel from
      inside other apps, with the cursor in the field, and hides it again. The
      Settings window shows "Launcher hotkey ⌃Space" and "The hotkey is on."
      If it doesn't open, ⌃Space may clash with macOS's "Select the previous
      input source" (System Settings > Keyboard > Keyboard Shortcuts > Input
      Sources): note whether that shortcut is on, and whether turning it off
      lets ⌃Space through. ⌥Space no longer opens the panel.

