// The window hatch on Apple: on the Mac the app's one window is the
// launcher's panel. Exact's own HUD panel (`windowKind="panel"`) opens only
// from a link press, never from the hotkey, so the main window takes the
// panel's part, and this hatch gives it what Contract cannot say: it joins
// every Space and shows over full-screen apps, has no title bar, and stays
// out of the Window menu and window cycling.
#if os(macOS)
import AppKit

/// What the window was before the hatch, to give back when the session leaves.
private struct Before {
    let behavior: NSWindow.CollectionBehavior
    let style: NSWindow.StyleMask
    let titleVisibility: NSWindow.TitleVisibility
    let transparent: Bool
    let movable: Bool
}
nonisolated(unsafe) private var before: [ObjectIdentifier: Before] = [:]

/// When the hatches connect (`window.isNew`), and when its size or safe area changes.
func windowHatch(_ window: ExactWindow) {
    guard let w = window.window else { return }
    let id = ObjectIdentifier(w)
    if before[id] == nil {
        before[id] = Before(behavior: w.collectionBehavior, style: w.styleMask, titleVisibility: w.titleVisibility,
                            transparent: w.titlebarAppearsTransparent, movable: w.isMovable)
    }
    // Every Space, over a full-screen app, and not one of the windows ⌘` cycles through.
    w.collectionBehavior.formUnion([.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle, .transient])
    w.collectionBehavior.remove([.managed, .participatesInCycle])
    w.isExcludedFromWindowsMenu = true
    // A panel's plain face: content to the edges, no title, no traffic lights.
    w.styleMask.insert(.fullSizeContentView)
    w.styleMask.remove([.miniaturizable, .resizable])
    w.titleVisibility = .hidden
    w.titlebarAppearsTransparent = true
    for button in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton] {
        w.standardWindowButton(button)?.isHidden = true
    }
    w.isMovable = false
    // Where the launcher opens: centred, a little above the middle.
    if window.isNew { w.center() }
}

/// The session is leaving the window: undo what the hatch set.
func windowHatchEnded(_ window: ExactWindow) {
    guard let w = window.window, let was = before.removeValue(forKey: ObjectIdentifier(w)) else { return }
    w.collectionBehavior = was.behavior
    w.styleMask = was.style
    w.titleVisibility = was.titleVisibility
    w.titlebarAppearsTransparent = was.transparent
    w.isMovable = was.movable
    for button in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton] {
        w.standardWindowButton(button)?.isHidden = false
    }
}
#else
func windowHatch(_ window: ExactWindow) {}
func windowHatchEnded(_ window: ExactWindow) {}
#endif
