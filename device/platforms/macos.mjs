import { execFileSync, spawn } from 'node:child_process';
import { wait } from '../host.mjs';

// The virtual key codes of the US layout.
const CODES = { a: 0, s: 1, d: 2, f: 3, h: 4, g: 5, z: 6, x: 7, c: 8, v: 9, b: 11, q: 12, w: 13, e: 14, r: 15, y: 16, t: 17, o: 31, u: 32, i: 34, p: 35, l: 37, j: 38, k: 40, n: 45, m: 46, ' ': 49, '-': 27, 2: 19 };
const NAMED = { enter: 36, delete: 51, space: 49, down: 125, escape: 53 };
const INPUTS = {
	ja: ['com.apple.inputmethod.Kotoeri.RomajiTyping', 'com.apple.inputmethod.Kotoeri.RomajiTyping.Japanese'],
	zh: ['com.apple.inputmethod.SCIM', 'com.apple.inputmethod.SCIM.ITABC'],
	en: ['com.apple.keylayout.US']
};
const keys = (...a) => {
	try { return execFileSync('out/keys', a.map(String), { encoding: 'utf8', timeout: 60000 }); } catch (e) { return `FAILED ${e.message}`; }
};

const scroll = (...a) => execFileSync('out/scroll', a.map((n) => (typeof n === 'number' ? String(Math.round(n)) : n)), { encoding: 'utf8', timeout: 60000 });

/** Safari on this Mac, with key and mouse events of the system. */
export async function connect(host) {
	let film = null;
	const d = {
		quiet: 800,
		scale: 1,
		origin: [0, 80],
		async open(url) { execFileSync('open', ['-a', 'Safari', url]); await wait(5000); },
		async shot(file) { execFileSync('screencapture', ['-x', file]); },
		async touch([x, y], { count = 1 } = {}) { keys('click', x, y, count); },
		/** The wheel of a mouse: `lines` for each of `count` steps. A positive number scrolls up. */
		async wheel([x, y], lines, count, gap) { scroll('wheel', x, y, lines, count, gap); },
		/** A gesture of a trackpad with its momentum. */
		async trackpad([x, y], pixels) { scroll('trackpad', x, y, pixels); },
		async move(from, to, { ms, hold }) { keys('drag', ...from, ...to, hold, ms); },
		async type(text, gap = 15) { keys(...[...text].flatMap((c) => ['key', CODES[c], '-', 25, 'wait', gap])); },
		async symbol(c) { if (c === '@') keys('key', CODES[2], 'shift', 30); else keys('key', CODES[c], '-', 30); },
		async press(name) { keys('key', NAMED[name], '-', 30); await wait(120); },
		async hold(name, ms) { keys('key', NAMED[name], '-', ms); },
		async shiftEnter() { keys('key', NAMED.enter, 'shift', 30); },
		async accent(base) { keys('key', CODES[base], '-', 1100); await wait(500); await d.shot('out/press-and-hold.png'); keys('key', CODES[2], '-', 30); },
		async dead(accent, base) { keys('key', CODES[accent], 'alt', 30, 'wait', 100, 'key', CODES[base] ?? NAMED[base], '-', 30); await wait(150); },
		async deadOnly(accent) { keys('key', CODES[accent], 'alt', 30); await wait(150); },
		async emoji() {
			keys('key', CODES.e, 'fn', 40);
			await wait(3000);
			await d.shot('out/emoji-panel.png');
			await d.type('grin', 60);
			await wait(1500);
			await d.shot('out/emoji-panel-2.png');
			keys('key', NAMED.down, '-', 30, 'wait', 300, 'key', NAMED.enter, '-', 30);
			await wait(1200);
			keys('key', NAMED.escape, '-', 30);
			await wait(500);
		},
		async ime(language) {
			console.log(INPUTS[language].map((id) => keys('select', id).trim()).join(' ; '), keys('window').trim());
			await wait(800);
			await d.focusEnd();
			await wait(500);
		},
		async candidate() { keys('key', NAMED.space, '-', 40); await wait(700); },
		// The first Enter closes the list of candidates, and the second one ends the composition.
		async commit() { keys('key', NAMED.enter, '-', 40, 'wait', 500, 'key', NAMED.enter, '-', 40); await wait(400); },
		async selectWord(text, at) { await d.doubleTap(await d.point(text, at)); },
		async menu(name) { keys('key', { Copy: CODES.c, Cut: CODES.x }[name], 'cmd', 40); await wait(400); },
		async paste(text, at) { await d.caret(text, at); keys('key', CODES.v, 'cmd', 40); await wait(500); },
		async startVideo(file) { film = spawn('screencapture', ['-v', `${file}.mov`], { stdio: ['pipe', 'inherit', 'inherit'] }); await wait(300); },
		async stopVideo() { film?.stdin.write('q'); await wait(200); film?.kill('SIGINT'); await wait(1500); },
		async reset() {}
	};
	return d;
}
