import { execFileSync, spawn } from 'node:child_process';
import { wait } from './host.mjs';
import { runAll } from './runner.mjs';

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

await runAll('macos', async (host) => {
	let offset = [0, 80];
	let film = null;
	const k = {
		quiet: 800,
		async open(url) { execFileSync('open', ['-a', 'Safari', url]); await wait(5000); },
		async shot(file) { execFileSync('screencapture', ['-x', file]); },
		async tapPage(x, y, count = 1) {
			for (let i = 0; i < 2; i++) {
				const before = host.state.log.length;
				keys('click', x + offset[0], y + offset[1], count);
				await wait(250);
				const down = host.state.log.slice(before).find((l) => l.startsWith('pointerdown'))?.match(/-?\d+/g).map(Number);
				if (!down) { console.log('no pointerdown', x, y); continue; }
				const error = [down[0] - x, down[1] - y];
				if (Math.abs(error[0]) < 2 && Math.abs(error[1]) < 2) return;
				offset = [offset[0] - error[0], offset[1] - error[1]];
				await wait(600);
			}
		},
		async type(text, gap = 15) { keys(...[...text].flatMap((c) => ['key', CODES[c], '-', 25, 'wait', gap])); },
		async symbol(c) { if (c === '@') keys('key', CODES[2], 'shift', 30); else keys('key', CODES[c], '-', 30); },
		async press(name) { keys('key', NAMED[name], '-', 30); await wait(120); },
		async hold(name, ms) { keys('key', NAMED[name], '-', ms); },
		async shiftEnter() { keys('key', NAMED.enter, 'shift', 30); },
		async accent(base) { keys('key', CODES[base], '-', 1100); await wait(500); await k.shot('out/press-and-hold.png'); keys('key', CODES[2], '-', 30); },
		async dead(accent, base) { keys('key', CODES[accent], 'alt', 30, 'wait', 100, 'key', CODES[base] ?? NAMED[base], '-', 30); await wait(150); },
		async deadOnly(accent) { keys('key', CODES[accent], 'alt', 30); await wait(150); },
		async emoji() {
			keys('key', CODES.e, 'fn', 40);
			await wait(3000);
			await k.shot('out/emoji-panel.png');
			await k.type('grin', 60);
			await wait(1500);
			await k.shot('out/emoji-panel-2.png');
			keys('key', NAMED.down, '-', 30, 'wait', 300, 'key', NAMED.enter, '-', 30);
			await wait(1200);
			keys('key', NAMED.escape, '-', 30);
			await wait(500);
		},
		async ime(language) {
			console.log(INPUTS[language].map((id) => keys('select', id).trim()).join(' ; '), keys('window').trim());
			await wait(800);
			await k.focusEnd();
			await wait(500);
		},
		async candidate() { keys('key', NAMED.space, '-', 40); await wait(700); },
		// The first Enter closes the list of candidates, and the second one ends the composition.
		async commit() { keys('key', NAMED.enter, '-', 40, 'wait', 500, 'key', NAMED.enter, '-', 40); await wait(400); },
		async selectWord(text, at) { await k.tapPage(...(await k.point(text, at)), 2); await wait(300); },
		async menu(name) { keys('key', { Copy: CODES.c, Cut: CODES.x }[name], 'cmd', 40); await wait(400); },
		async paste(text, at) { await k.caret(text, at); keys('key', CODES.v, 'cmd', 40); await wait(500); },
		async before(slug, run) {
			film = spawn('screencapture', ['-v', `out/${run}/${slug}.mov`], { stdio: ['pipe', 'inherit', 'inherit'] });
			await wait(300);
		},
		async after() { film?.stdin.write('q'); await wait(200); film?.kill('SIGINT'); await wait(1500); }
	};
	return k;
});
