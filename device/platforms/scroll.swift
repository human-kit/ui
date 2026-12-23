import CoreGraphics
import Foundation
// Posts real scroll events to macOS. A positive amount scrolls up.
// scroll wheel <x> <y> <lines> <count> <gap ms> | trackpad <x> <y> <pixels of the first event>
let source = CGEventSource(stateID: .hidSystemState)
let a = Array(CommandLine.arguments.dropFirst())
func sleepMs(_ ms: Int) { usleep(UInt32(ms * 1000)) }
let place = CGPoint(x: Double(a[1])!, y: Double(a[2])!)
CGEvent(mouseEventSource: source, mouseType: .mouseMoved, mouseCursorPosition: place, mouseButton: .left)!.post(tap: .cghidEventTap)
sleepMs(80)
func post(_ unit: CGScrollEventUnit, _ amount: Int32, _ phase: Int64, _ momentum: Int64) {
	let e = CGEvent(scrollWheelEvent2Source: source, units: unit, wheelCount: 1, wheel1: amount, wheel2: 0, wheel3: 0)!
	e.location = place
	if phase + momentum > 0 {
		e.setIntegerValueField(CGEventField(rawValue: 88)!, value: 1)
		e.setIntegerValueField(CGEventField(rawValue: 99)!, value: phase)
		e.setIntegerValueField(CGEventField(rawValue: 123)!, value: momentum)
	}
	e.post(tap: .cghidEventTap)
}
if a[0] == "wheel" {
	for _ in 0..<Int(a[4])! { post(.line, Int32(a[3])!, 0, 0); sleepMs(Int(a[5])!) }
} else {
	// The phases of a trackpad: the fingers move and lift, then the momentum slows down.
	var speed = Double(a[3])!
	post(.pixel, Int32(speed / 3), 1, 0); sleepMs(16)
	for _ in 0..<6 { post(.pixel, Int32(speed), 2, 0); sleepMs(16) }
	post(.pixel, 0, 4, 0); sleepMs(16)
	post(.pixel, Int32(speed), 0, 1); sleepMs(16)
	while abs(speed) >= 1 { speed *= 0.965; post(.pixel, Int32(speed), 0, 2); sleepMs(16) }
	post(.pixel, 0, 0, 3)
}
