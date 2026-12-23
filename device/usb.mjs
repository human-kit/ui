import { execFileSync, spawn } from 'node:child_process';

const CODES = { a: 30, b: 48, c: 46, d: 32, e: 18, f: 33, g: 34, h: 35, i: 23, j: 36, k: 37, l: 38, m: 50, n: 49, o: 24, p: 25, q: 16, r: 19, s: 31, t: 20, u: 22, v: 47, w: 17, x: 45, y: 21, z: 44, ' ': 57, enter: 28, shift: 42, keypadEnter: 96, delete: 14 };

/** A USB keyboard for the Linux kernel of the emulator: real scan codes, at the speed of a person. */
export function usbKeyboard() {
	// As on a phone from the shop: the on-screen keyboard hides while a real one is connected.
	const both = (on) => execFileSync('adb', ['shell', `settings put secure show_ime_with_hard_keyboard ${on}`]);
	both(0);
	const p = spawn('adb', ['shell', 'uinput', '-']);
	for (const s of [p.stderr, p.stdout]) s.on('data', (x) => console.log('uinput', String(x).slice(0, 300)));
	const send = (o) => p.stdin.write(JSON.stringify({ id: 1, ...o }) + '\n');
	send({ command: 'register', name: 'USB Keyboard', vid: 0x1234, pid: 0x5679, bus: 'usb', configuration: [{ type: 100, data: [1] }, { type: 101, data: Array.from({ length: 125 }, (_, i) => i + 1) }] });
	const set = (name, value) => { send({ command: 'inject', events: [1, CODES[name], value, 0, 0, 0] }); send({ command: 'delay', duration: 60 }); };
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	return {
		async press(name, shift) {
			if (shift) set('shift', 1);
			set(name, 1); set(name, 0);
			if (shift) set('shift', 0);
			await wait(shift ? 700 : 450);
		},
		async type(text) { for (const c of text) await this.press(c); },
		/** Also shows the on-screen keyboard, as with the switch in the settings of the phone. */
		withScreen: () => both(1),
		stop() { p.stdin.end(); p.kill(); both(1); }
	};
}

const MAC = { a: 0, s: 1, d: 2, f: 3, h: 4, g: 5, z: 6, x: 7, c: 8, v: 9, b: 11, q: 12, w: 13, e: 14, r: 15, y: 16, t: 17, o: 31, u: 32, i: 34, p: 35, l: 37, j: 38, k: 40, n: 45, m: 46, ' ': 49, enter: 36, keypadEnter: 76, delete: 51 };

/** The keyboard of the Mac, that the simulator gives to the phone as a connected keyboard. */
export function simulatorKeyboard() {
	execFileSync('osascript', ['-e', 'tell application "Simulator" to activate']);
	const keys = (...args) => execFileSync('out/keys', args.map(String), { stdio: 'inherit' });
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	return {
		async press(name, shift) {
			if (shift) keys('down', 56, 'key', MAC[name], 'shift', 60, 'up', 56);
			else keys('key', MAC[name], '-', 60);
			await wait(500);
		},
		async type(text) { for (const c of text) await this.press(c); },
		stop() {}
	};
}
