import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { wait } from './host.mjs';
import { runAll } from './runner.mjs';
import { session } from './appium.mjs';

const udid = process.env.UDID;
const CJK = /[\u3040-\u30ff\u4e00-\u9fff]/;
const LABELS = /空白|空格|改行|换行|確定|确认|変換|次候補|确定/;
const EMOJI = /\p{Extended_Pictographic}/u;

await runAll('ios', async (host) => {
	const s = await session(udid);
	await s.settings({ keyboardAutocorrection: true, keyboardPrediction: true });
	let offset = [0, 59];
	let map = null;
	let film = null;
	let landscape = false;
	const nodes = async () =>
		[...(await s.source()).matchAll(/<XCUIElementType(\w+) ([^>]*)>/g)].map(([, type, a]) => {
			const g = (n) => a.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1] ?? '';
			return { type, name: g('name').replace(/&amp;/g, '&'), label: g('label').replace(/&amp;/g, '&'), value: g('value'), visible: g('visible') === 'true', x: +g('x'), y: +g('y'), w: +g('width'), h: +g('height') };
		});
	const mid = (n) => [n.x + n.w / 2, n.y + n.h / 2];
	const save = (name, list) => writeFileSync(`out/${name}.json`, JSON.stringify(list.slice(-110), null, 0));
	const low = (name) => (name.length === 1 ? name.toLowerCase() : name);
	// The keys of the layout that the keyboard shows.
	const read = async () => {
		const all = await nodes();
		map = { all, keys: {} };
		const at = all.findIndex((n) => n.type === 'Keyboard');
		if (at < 0) return map;
		for (const n of all.slice(at)) {
			if (!['Key', 'Button'].includes(n.type) || !n.w) continue;
			map.keys[low(n.name)] ??= mid(n);
			if (n.label) map.keys[low(n.label)] ??= mid(n);
		}
		return map;
	};
	const need = async (...names) => {
		for (let i = 0; i < 3; i++) {
			if (!map || i) { await wait(i * 400); await read(); }
			const name = names.find((n) => map.keys[n]);
			if (name) return map.keys[name];
		}
		save('no-key', map.all);
		throw new Error(`no key ${names}: ${Object.keys(map.keys).join(' ')}`);
	};
	const tapNode = async (test, what, tries = 4) => {
		let all = [];
		for (let i = 0; i < tries; i++) {
			all = await nodes();
			const n = all.filter((n) => n.visible && test(n)).pop();
			if (n) { await s.touches([mid(n)]); return n; }
			await wait(500);
		}
		save(`no-element-${what.replace(/\W+/g, '-')}`, all);
		throw new Error(`no element ${what}`);
	};
	const k = {
		quiet: 600,
		async open(url) { execFileSync('xcrun', ['simctl', 'openurl', udid, url]); await wait(3000); },
		async shot(file) { execFileSync('xcrun', ['simctl', 'io', udid, 'screenshot', '--type=png', file], { stdio: 'ignore' }); },
		async tapPage(x, y, count = 1) {
			for (let i = 0; i < 2; i++) {
				const before = host.state.log.length;
				await s.touches(Array.from({ length: count }, () => [x + offset[0], y + offset[1], 40, 70]));
				await wait(350);
				const down = host.state.log.slice(before).find((l) => l.startsWith('pointerdown'))?.match(/-?\d+/g).map(Number);
				if (!down) { if (count > 1) return; console.log('no pointerdown', x, y); await wait(500); continue; }
				const error = [down[0] - x, down[1] - y];
				if (Math.abs(error[0]) < 3 && Math.abs(error[1]) < 3) return;
				offset = [offset[0] - error[0], offset[1] - error[1]];
				await wait(700);
			}
		},
		async keyboardShown() { if (!map?.keys.q) { await wait(1500); await read(); } },
		async type(text, gap = 30) {
			await need('q', 'a');
			const list = [];
			for (const c of text) list.push([...(c === ' ' ? await need('space', '空白', '空格') : await need(c)), 35, gap]);
			await s.touches(list);
		},
		async symbol(c) {
			await s.touches([await need('more', 'numbers')]);
			await wait(500); map = null;
			await s.touches([await need(c)]);
			await wait(400); await read();
			if (!map.keys.q) { await s.touches([await need('more', 'letters')]); await wait(500); await read(); }
		},
		async press(name) {
			const names = { enter: ['Return', 'return', '改行', '换行', '確定', '确认'], delete: ['delete'], space: ['space', '空白', '空格'] }[name];
			await s.touches([await need(...names)]);
			await wait(150);
		},
		async hold(name, ms) { await s.touches([[...(await need(name)), ms, 50]]); },
		async shiftEnter() {
			const shift = await need('shift');
			await s.touches([[...shift, 40, 120], [...(await need('Return', 'return')), 40, 60]]);
		},
		async accent(base, accent) {
			const from = (await need(base)).map(Math.round);
			// The popup shows only while the finger is down: read its place during a first long press.
			const held = s.touches([[...from, 4000, 50]]).catch((e) => console.log('held', String(e).slice(0, 200)));
			await wait(1300);
			await k.shot('out/accent-popup.png');
			await held;
			await wait(300);
			await k.press('delete');
			const target = [from[0] + 36, from[1] - 52];
			await s.call('POST', '/actions', { actions: [{ type: 'pointer', id: 'f', parameters: { pointerType: 'touch' }, actions: [
				{ type: 'pointerMove', duration: 0, x: from[0], y: from[1] }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 1000 },
				{ type: 'pointerMove', duration: 300, x: Math.round(target[0]), y: Math.round(target[1]) }, { type: 'pause', duration: 200 }, { type: 'pointerUp', button: 0 }
			] }] });
		},
		// A word in the bar over the keyboard.
		async suggestion(word) {
			const same = (t) => t.toLowerCase().replace(/[“”"]/g, '') === word;
			await tapNode((n) => n.y > 300 && !['TextView', 'WebView', 'StaticText'].includes(n.type) && (same(n.name) || same(n.label)), `suggestion ${word}`);
		},
		// Taps the globe until the keyboard is the one that the test wants.
		async next(test, what) {
			for (let i = 0; i < 6; i++) {
				await read();
				if (test(map)) return;
				const globe = map.keys['Next keyboard'] ?? map.keys['Next Keyboard'] ?? map.keys.Emoji ?? map.keys['次のキーボード'] ?? map.keys['下一个键盘'];
				if (!globe) { save('no-globe', map.all); throw new Error(`no globe for ${what}: ${Object.keys(map.keys).join(' ')}`); }
				await s.touches([globe]);
				await wait(1200);
			}
			save(`no-keyboard-${what}`, map.all);
			throw new Error(`no keyboard ${what}`);
		},
		async emoji() {
			const cellOf = (m) => m.all.find((n) => n.visible && n.type === 'Key' && EMOJI.test(n.name + n.label));
			await k.next(cellOf, 'emoji');
			const cell = cellOf(map);
			console.log('emoji', cell.name, cell.label);
			await s.touches([mid(cell)]);
			await wait(500);
			await k.ime('en');
		},
		async ime(language) {
			const label = { ja: /空白/, zh: /空格/, en: /^space$/ }[language];
			await k.next((m) => m.keys.a && m.all.some((n) => label.test(n.name) || label.test(n.label)), language);
		},
		async candidate() {
			const all = await nodes();
			const list = all.filter((n) => n.visible && n.y > 300 && CJK.test(n.label) && !LABELS.test(n.label) && !['TextView', 'WebView', 'StaticText', 'Application'].includes(n.type));
			console.log('candidates', list.slice(0, 6).map((n) => `${n.type}:${n.label}`).join(' '));
			const n = list.find((n) => /[\u4e00-\u9fff]/.test(n.label)) ?? list[0];
			if (!n) { save('no-candidate', all); throw new Error('no candidate'); }
			await s.touches([mid(n)]);
			await wait(500);
			map = null;
		},
		// Ends a composition that still runs, with the Return key.
		async commit() {
			const log = host.state.log.filter((l) => l.startsWith('composition'));
			if (log.length && !log.at(-1).startsWith('compositionend')) { map = null; await k.press('enter'); }
			await wait(400);
			map = null;
		},
		async selectWord(text, at) {
			if (!host.state.focused) await k.focusEnd();
			await wait(500);
			await k.tapPage(...(await k.point(text, at)), 2);
			await wait(900);
		},
		async menu(name) { await tapNode((n) => ['MenuItem', 'Button', 'StaticText'].includes(n.type) && (n.label === name || n.name === name), `menu ${name}`); await wait(500); },
		async paste(text, at) {
			await k.caret(text, at);
			await wait(600);
			for (let i = 0; i < 3; i++) {
				await k.tapPage(...(await k.point(text, at)));
				await wait(1200);
				const all = await nodes();
				const n = all.find((n) => n.visible && n.label === 'Paste');
				if (n) { await s.touches([mid(n)]); await wait(900); return; }
				if (i === 2) save('no-paste', all);
			}
			throw new Error('no Paste in the menu');
		},
		async rotate(orientation) {
			await s.call('POST', '/orientation', { orientation });
			landscape = orientation === 'LANDSCAPE';
			await wait(2500);
			map = null;
		},
		async hideKeyboard() { await tapNode((n) => n.type === 'Button' && /^(done|hide keyboard)$/i.test(n.label || n.name), 'Done'); await wait(1200); map = null; },
		async before(slug, run) {
			map = null;
			film = spawn('xcrun', ['simctl', 'io', udid, 'recordVideo', '--codec=h264', '--force', `out/${run}/${slug}.mp4`], { stdio: 'ignore' });
			await wait(700);
		},
		async after() {
			film?.kill('SIGINT');
			await new Promise((resolve) => { film.once('exit', resolve); setTimeout(resolve, 6000); });
			if (landscape) await k.rotate('PORTRAIT');
			await read();
			const foreign = map.all.some((n) => n.type === 'Keyboard') && !map.all.some((n) => n.name === 'space' || n.label === 'space');
			if (foreign) await k.ime('en');
			map = null;
		}
	};
	return k;
});
