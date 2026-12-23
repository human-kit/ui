import AppKit
import Carbon
import CoreGraphics
import Foundation
// Posts real key and mouse events to macOS, thus the text goes through its input methods.
// keys key <code> <cmd|shift|alt|ctrl,...|-> <hold ms> | click <x> <y> <count> | move x y | sources | select <id> | trusted | wait <ms>
let source = CGEventSource(stateID: .hidSystemState)
func sleepMs(_ ms: Int) { usleep(UInt32(ms * 1000)) }
func flags(_ text: String) -> CGEventFlags {
	var out: CGEventFlags = []
	for part in text.split(separator: ",") {
		switch part { case "cmd": out.insert(.maskCommand); case "shift": out.insert(.maskShift); case "alt": out.insert(.maskAlternate); case "ctrl": out.insert(.maskControl); case "fn": out.insert(.maskSecondaryFn); default: break }
	}
	return out
}
func key(_ code: CGKeyCode, _ f: CGEventFlags, _ hold: Int) {
	let down = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: true)!
	down.flags = f; down.post(tap: .cghidEventTap)
	if hold > 400 {
		var left = hold - 400; sleepMs(400)
		while left > 0 {
			let again = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: true)!
			again.flags = f; again.setIntegerValueField(.keyboardEventAutorepeat, value: 1); again.post(tap: .cghidEventTap)
			sleepMs(50); left -= 50
		}
	} else { sleepMs(max(hold, 10)) }
	let up = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: false)!
	up.flags = f; up.post(tap: .cghidEventTap)
}
func inputs() -> [TISInputSource] { TISCreateInputSourceList(nil, true).takeRetainedValue() as! [TISInputSource] }
func id(_ s: TISInputSource) -> String { Unmanaged<CFString>.fromOpaque(TISGetInputSourceProperty(s, kTISPropertyInputSourceID)).takeUnretainedValue() as String }
var args = Array(CommandLine.arguments.dropFirst())
func next() -> String { args.isEmpty ? "" : args.removeFirst() }
while !args.isEmpty {
	switch next() {
	case "key": let c = CGKeyCode(next())!; let f = flags(next()); key(c, f, Int(next())!); sleepMs(15)
	case let word where word == "down" || word == "up":
		let e = CGEvent(keyboardEventSource: source, virtualKey: CGKeyCode(next())!, keyDown: word == "down")!
		e.flags = word == "down" ? .maskShift : []; e.post(tap: .cghidEventTap); sleepMs(80)
	case "wait": sleepMs(Int(next())!)
	case "click":
		let p = CGPoint(x: Double(next())!, y: Double(next())!); let count = Int(next())!
		CGEvent(mouseEventSource: source, mouseType: .mouseMoved, mouseCursorPosition: p, mouseButton: .left)!.post(tap: .cghidEventTap); sleepMs(50)
		for i in 1...count {
			for type in [CGEventType.leftMouseDown, .leftMouseUp] {
				let e = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: p, mouseButton: .left)!
				e.setIntegerValueField(.mouseEventClickState, value: Int64(i)); e.post(tap: .cghidEventTap); sleepMs(40)
			}
		}
	case "drag":
		let v = (0..<6).map { _ in Double(next())! }
		func mouse(_ type: CGEventType, _ x: Double, _ y: Double) { CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: CGPoint(x: x, y: y), mouseButton: .left)!.post(tap: .cghidEventTap) }
		mouse(.mouseMoved, v[0], v[1]); sleepMs(50); mouse(.leftMouseDown, v[0], v[1]); sleepMs(Int(v[4]))
		let steps = max(4, Int(v[5] / 16))
		for i in 1...steps { let t = Double(i) / Double(steps); mouse(.leftMouseDragged, v[0] + (v[2] - v[0]) * t, v[1] + (v[3] - v[1]) * t); sleepMs(16) }
		mouse(.leftMouseUp, v[2], v[3])
	case "sources": print(inputs().map(id).joined(separator: "\n"))
	case "select":
		let want = next()
		if let s = inputs().first(where: { id($0) == want }) { print("enable", TISEnableInputSource(s), "select", TISSelectInputSource(s)) } else { print("no source", want) }
	case "window":
		// A new input source reaches the other applications only after the focus moves.
		let app = NSApplication.shared
		app.setActivationPolicy(.accessory)
		let window = NSWindow(contentRect: NSRect(x: 5, y: 5, width: 4, height: 4), styleMask: [.titled], backing: .buffered, defer: false)
		window.makeKeyAndOrderFront(nil)
		app.activate(ignoringOtherApps: true)
		RunLoop.current.run(until: Date().addingTimeInterval(0.4))
		window.close()
		print("window", id(TISCopyCurrentKeyboardInputSource().takeRetainedValue()))
	case "trusted": print("trusted", AXIsProcessTrusted(), "post", CGPreflightPostEventAccess())
	default: break
	}
}
