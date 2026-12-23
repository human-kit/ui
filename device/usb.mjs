import { spawn } from 'node:child_process';

const CODES = { a: 30, b: 48, c: 46, d: 32, e: 18, f: 33, g: 34, h: 35, i: 23, j: 36, k: 37, l: 38, m: 50, n: 49, o: 24, p: 25, q: 16, r: 19, s: 31, t: 20, u: 22, v: 47, w: 17, x: 45, y: 21, z: 44, ' ': 57, enter: 28, shift: 42, keypadEnter: 96, delete: 14 };

/** A USB keyboard for the Linux kernel of the emulator: real scan codes, at the speed of a person. */
export function usbKeyboard() {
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
		stop() { p.stdin.end(); p.kill(); }
	};
}
