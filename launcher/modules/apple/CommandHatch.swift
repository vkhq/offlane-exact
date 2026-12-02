// The `command` hatch on Apple: what the launcher's commands need of AppKit.
// It marks two nodes. The status menu's Settings… row is an NSMenuItem: the
// hatch keeps it, since running it is the one way to open Settings' window
// from code (a hatch's click() is refused on a link with no press handler,
// and an accessory app's main menu has no ⌘, item). The other is a hidden
// node in the panel: each time its `data-runs` moves on, the command in
// `data-command` runs:
//   settings  runs the status menu's Settings… row, which opens (or brings
//             forward) Settings' window
//   about     the standard About panel, in front
//   quit      the app quits, as its status menu's Quit does
#if os(macOS)
import AppKit

/// The count each hatched node last acted on, so a change of another word runs nothing.
nonisolated(unsafe) private var acted: [ObjectIdentifier: String] = [:]

/// The status menu's Settings… row, once its hatch has connected.
nonisolated(unsafe) private weak var settingsRow: NSMenuItem?

func commandHatch(_ element: ExactElement) {
    if element.isNew { element.diagnostics.log("command: on \(String(describing: element.platform.map { type(of: $0) }))") }
    if let row = element.platform as? NSMenuItem {
        if element.isNew { element.diagnostics.log("command: Settings… row \(row.title)") }
        settingsRow = row
        return
    }
    let id = ObjectIdentifier(element)
    let seq = element.data[.runs] ?? ""
    if element.isNew { acted[id] = seq; return }
    guard acted[id] != seq else { return }
    acted[id] = seq
    let command = element.data[.command] ?? ""
    element.diagnostics.log("command \(command)")
    switch command {
    case "settings":
        if let row = settingsRow, let menu = row.menu, menu.index(of: row) >= 0 {
            element.diagnostics.log("command settings: the status menu's row")
            menu.performActionForItem(at: menu.index(of: row))
        } else if let (menu, index) = settingsItem(in: NSApp.mainMenu) {
            element.diagnostics.log("command settings: menu item \(menu.items[index].title)")
            menu.performActionForItem(at: index)
        } else {
            element.diagnostics.log("command settings: no Settings… row (platform: \(String(describing: element.platform.map { type(of: $0) }))) and no ⌘, item; clicking the link")
            element.click()
        }
    case "about":
        if #available(macOS 14.0, *) { NSApp.activate() } else { NSApp.activate(ignoringOtherApps: true) }
        NSApp.orderFrontStandardAboutPanel(nil)
    case "quit":
        NSApp.terminate(nil)
    default:
        break
    }
}

func commandHatchEnded(_ element: ExactElement) {
    acted[ObjectIdentifier(element)] = nil
}

/// The ⌘, item in a menu or its submenus, with its index there.
private func settingsItem(in menu: NSMenu?) -> (NSMenu, Int)? {
    guard let menu else { return nil }
    for (index, item) in menu.items.enumerated() {
        if item.keyEquivalent == ",", item.keyEquivalentModifierMask.intersection(.deviceIndependentFlagsMask) == .command,
           item.action != nil {
            return (menu, index)
        }
        if let found = settingsItem(in: item.submenu) { return found }
    }
    return nil
}
#else
func commandHatch(_ element: ExactElement) {}
func commandHatchEnded(_ element: ExactElement) {}
#endif
