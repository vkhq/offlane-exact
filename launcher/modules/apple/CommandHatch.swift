// The `command` hatch on Apple: what the launcher's commands need of AppKit.
// The view marks a hidden link to Settings with hatch="command"; each time
// its `data-runs` moves on, the command in `data-command` runs:
//   settings  presses the link, which opens (or brings forward) Settings' window
//   about     the standard About panel, in front
//   quit      the app quits, as its status menu's Quit does
#if os(macOS)
import AppKit

/// The count each hatched node last acted on, so a change of another word runs nothing.
nonisolated(unsafe) private var acted: [ObjectIdentifier: String] = [:]

func commandHatch(_ element: ExactElement) {
    let id = ObjectIdentifier(element)
    let seq = element.data[.runs] ?? ""
    if element.isNew { acted[id] = seq; return }
    guard acted[id] != seq else { return }
    acted[id] = seq
    let command = element.data[.command] ?? ""
    element.diagnostics.log("command \(command)")
    switch command {
    case "settings":
        element.click()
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
#else
func commandHatch(_ element: ExactElement) {}
func commandHatchEnded(_ element: ExactElement) {}
#endif
