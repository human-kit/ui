import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { wait } from './host.mjs';
import { runAll } from './runner.mjs';

const GBOARD = 'com.google.android.inputmethod.latin';
const adb = (args, options = {}) => execFileSync('adb', args, { maxBuffer: 1e8, timeout: 120000, ...options });
const sh = (c) => {
	try { return adb(['shell', c], { encoding: 'utf8' }); } catch (e) { console.log('adb', c.slice(0, 80), String(e.message).slice(0, 200)); return ''; }
};
/** The elements of all the windows, with the keys of Gboard. */
const nodes = () => {
	for (let i = 0; i < 3; i++) {
		sh('uiautomator dump --windows /sdcard/ui.xml > /dev/null 2>&1');
		const list = [...sh('cat /sdcard/ui.xml').matchAll(/<node [^>]*>/g)].map(([t]) => {
			const g = (k) => t.match(new RegExp(` ${k}="([^"]*)"`))?.[1] ?? '';
			const b = g('bounds').match(/-?\d+/g)?.map(Number) ?? [0, 0, 0, 0];
			return { pkg: g('package'), id: g('resource-id').split('/').pop(), text: g('text'), desc: g('content-desc'), b, at: [(b[0] + b[2]) >> 1, (b[1] + b[3]) >> 1] };
		});
		if (list.length) return list;
	}
	return [];
};
const ime = (n) => n.pkg === GBOARD;
const tap = ([x, y]) => sh(`input tap ${Math.round(x)} ${Math.round(y)}`);
const tapNode = async (test, what, tries = 4) => {
	for (let i = 0; i < tries; i++) {
		const n = nodes().find(test);
		if (n) { tap(n.at); return n; }
		await wait(400);
	}
	throw new Error(`no element ${what}`);
};
const save = (name, list) => writeFileSync(`out/${name}.json`, JSON.stringify(list));

await runAll('android', async (host) => {
	const ratio = Number(process.env.RATIO || 2.625);
	let offset = [0, 286];
	let map = null;
	let film = null;
	let first = true;
	const read = () => {
		map = { all: nodes().filter(ime), keys: {} };
		for (const n of map.all) if (n.desc) map.keys[n.desc.length === 1 ? n.desc.toLowerCase() : n.desc] ??= n.at;
		return map;
	};
	const need = async (...names) => {
		for (let i = 0; i < 3; i++) {
			if (!map || i) { await wait(i * 500); read(); }
			const name = names.find((n) => map.keys[n]);
			if (name) return map.keys[name];
		}
		save('no-key', map.all);
		throw new Error(`no key ${names}: ${Object.keys(map.keys).join(' ')}`);
	};
	/** Adds the Japanese and Chinese keyboards in the settings of Gboard. */
	async function addKeyboards() {
		for (const [query, title] of [['japanese', '日本語'], ['chinese', '中文']]) {
			sh(`am start -n ${GBOARD}/com.google.android.apps.inputmethod.latin.preference.SettingsActivity --activity-clear-task`);
			await wait(2500);
			try {
				await tapNode((n) => n.text === 'Languages', 'Languages'); await wait(1500);
				await tapNode((n) => /add keyboard/i.test(n.text), 'Add keyboard'); await wait(2500);
				await tapNode((n) => /search/i.test(n.text + n.desc + n.id), 'search'); await wait(1200);
				sh(`input text ${query}`); await wait(2000);
				await k.shot(`out/setup-${query}-1.png`);
				await tapNode((n) => n.id === 'title' && n.text.startsWith(title), title); await wait(2500);
				await k.shot(`out/setup-${query}-2.png`);
				save(`setup-${query}`, nodes());
				if (query === 'japanese') try { await tapNode((n) => /^qwerty$/i.test(n.text), 'QWERTY', 2); await wait(800); } catch (e) { console.log(String(e)); }
				await k.shot(`out/setup-${query}-3.png`);
				await tapNode((n) => /^done$/i.test(n.text), 'Done'); await wait(2500);
				await k.shot(`out/setup-${query}-4.png`);
			} catch (e) { console.log('setup', query, String(e)); await k.shot(`out/setup-${query}-error.png`); }
		}
		sh('input keyevent KEYCODE_HOME');
	}
	const page = (x, y) => [Math.round(x * ratio + offset[0]), Math.round(y * ratio + offset[1])];
	const k = {
		quiet: 1200,
		async open(url) {
			// Gboard learns the words of the user: each editor starts with a keyboard that knows nothing.
			sh(`pm clear ${GBOARD}`); await wait(1500);
			await addKeyboards();
			map = null;
			sh('am force-stop com.android.chrome');
			sh(`am start -a android.intent.action.VIEW -d ${url} com.android.chrome`);
			await wait(6000);
		},
		async ready() {
			if (first) try { await wait(2000); await tapNode((n) => /no thanks/i.test(n.text), 'No thanks', 6); } catch (e) { console.log(String(e)); }
			first = false;
			await wait(1000);
		},
		async shot(file) { writeFileSync(file, adb(['exec-out', 'screencap', '-p'])); },
		async tapPage(x, y) {
			for (let i = 0; i < 2; i++) {
				const before = host.state.log.length;
				tap(page(x, y));
				await wait(350);
				const down = host.state.log.slice(before).find((l) => l.startsWith('pointerdown'))?.match(/-?\d+/g).map(Number);
				if (!down) { console.log('no pointerdown', x, y); await wait(500); continue; }
				const error = [down[0] - x, down[1] - y];
				if (Math.abs(error[0]) < 3 && Math.abs(error[1]) < 3) return;
				offset = [offset[0] - error[0] * ratio, offset[1] - error[1] * ratio];
				await wait(700);
			}
		},
		async keyboardShown() { if (!map?.keys.q) { await wait(1200); read(); } },
		async type(text, gap = 0) {
			await need('q');
			const taps = [];
			for (const c of text) taps.push(`input tap ${(c === ' ' ? await need('Space', '空格', 'スペース') : await need(c)).join(' ')}`);
			sh(taps.join(gap ? `; sleep ${gap / 1000}; ` : '; '));
		},
		async symbol(c) {
			tap(await need('Symbol keyboard')); await wait(500); map = null;
			tap(await need(c, { '-': 'Dash', '@': 'At' }[c])); await wait(400); read();
			if (!map.keys.q) { tap(await need('Letter keyboard', 'Letters keyboard', 'Alphabet keyboard', 'Letters')); await wait(500); read(); }
		},
		async press(name) {
			tap(await need(...{ enter: ['Enter', 'Send', 'Next', 'Done', '改行', '确定', '完了'], delete: ['Delete', '削除', '删除'], space: ['Space', '空格', 'スペース'] }[name]));
			await wait(150);
		},
		async hold(name, ms) { const [x, y] = await need('Delete'); sh(`input swipe ${x} ${y} ${x} ${y} ${ms}`); },
		async shiftEnter() { const a = await need('Shift'); const b = await need('Enter'); sh(`input tap ${a.join(' ')}; sleep 0.15; input tap ${b.join(' ')}`); },
		async accent(base, accent) {
			const [x, y] = await need(base);
			sh(`input motionevent DOWN ${x} ${y}`); await wait(900);
			const popup = nodes().find((n) => ime(n) && (n.desc === accent || n.text === accent));
			await k.shot('out/accent-popup.png');
			console.log('accent', popup?.at);
			const to = popup?.at ?? [x + 116, 1548];
			sh(`input motionevent MOVE ${(x + to[0]) >> 1} ${(y + to[1]) >> 1}; input motionevent MOVE ${to.join(' ')}; sleep 0.2; input motionevent UP ${to.join(' ')}`);
			await wait(300);
		},
		// A word in the bar over the keyboard.
		async suggestion(word) {
			save(`suggestions-${word}`, nodes().filter(ime));
			await tapNode((n) => ime(n) && !n.id.startsWith('key_pos') && (n.desc.toLowerCase() === word || n.text.toLowerCase() === word), `suggestion ${word}`);
			await wait(300);
		},
		async emoji() {
			tap(await need('Emoji button', 'Switch to emoji keyboard')); await wait(2500);
			await k.shot('out/emoji-panel.png');
			const all = nodes().filter(ime);
			save('emoji-panel', all);
			const cell = all.find((n) => /\p{Extended_Pictographic}/u.test(n.text + n.desc) && n.b[1] > 1500 && n.b[3] - n.b[1] > 60) ?? all.find((n) => /grin|smil/i.test(n.desc));
			if (!cell) throw new Error('no emoji cell');
			console.log('emoji', cell.text, cell.desc);
			tap(cell.at); await wait(500);
			const back = nodes().find((n) => ime(n) && (/^abc$/i.test(n.text) || /letter|alphabet|back to/i.test(n.desc)));
			if (back) tap(back.at);
			await wait(900); map = null;
		},
		async ime(language) {
			const test = { ja: /日本語|Japanese/, zh: /中文|Chinese|拼音/, en: /English/ }[language];
			for (let i = 0; i < 6; i++) {
				read();
				const row = map.all.filter((n) => n.id.includes('space') || (n.b[1] > 2050 && n.b[1] < 2290)).map((n) => n.desc + n.text).join(' ');
				if (test.test(row) || (language === 'en' && map.keys.q && !/日本語|中文|拼音|Japanese|Chinese/.test(row))) return;
				if (i === 0) { await k.shot(`out/ime-${language}.png`); save(`ime-${language}`, map.all); }
				const globe = map.all.find((n) => /next language|switch.*language|言語|语言/i.test(n.desc))?.at;
				const space = map.all.find((n) => n.id.includes('space'));
				if (globe) tap(globe); else if (space) sh(`input swipe ${space.at.join(' ')} ${space.at.join(' ')} 900`);
				await wait(1300);
				if (i === 1) await k.shot(`out/ime-${language}-2.png`);
			}
			throw new Error(`no keyboard ${language}`);
		},
		async candidate() {
			const all = nodes().filter(ime);
			save('candidates', all);
			const n = all.find((n) => /[\u4e00-\u9fff]/.test(n.desc + n.text) && n.b[1] < 1660 && n.b[1] > 1300 && n.b[2] - n.b[0] > 40);
			if (!n) throw new Error('no candidate');
			console.log('candidate', n.desc || n.text);
			tap(n.at); await wait(500); map = null;
		},
		async commit() {
			const log = host.state.log.filter((l) => l.startsWith('composition'));
			if (log.length && !log.at(-1).startsWith('compositionend')) { map = null; await k.press('enter'); }
			await wait(300);
		},
		// A long press selects a word on Android.
		async selectWord(text, at) {
			if (!host.state.focused) await k.focusEnd();
			const [x, y] = page(...(await k.point(text, at)));
			sh(`input swipe ${x} ${y} ${x} ${y} 900`); await wait(1000);
		},
		async menu(name) { await tapNode((n) => n.text === name || n.desc === name, `menu ${name}`); await wait(500); },
		async paste(text, at) {
			await k.caret(text, at);
			const [x, y] = page(...(await k.point(text, at)));
			sh(`input swipe ${x + 70} ${y} ${x + 70} ${y} 900`); await wait(900);
			await k.shot('out/paste-menu.png');
			await tapNode((n) => n.text === 'Paste' && !ime(n), 'Paste');
			await wait(700);
		},
		async rotate(orientation) {
			sh(`settings put system accelerometer_rotation 0; settings put system user_rotation ${orientation === 'LANDSCAPE' ? 1 : 0}`);
			await wait(3000); map = null;
		},
		async hideKeyboard() { sh('input keyevent KEYCODE_BACK'); await wait(1200); map = null; },
		async before(slug) {
			film = spawn('adb', ['shell', `screenrecord --bit-rate 2000000 --size 540x1200 --time-limit 175 /sdcard/${slug}.mp4`], { stdio: 'ignore' });
			await wait(400);
		},
		async after(slug, run) {
			sh('pkill -INT screenrecord'); await wait(1200); film?.kill();
			sh('settings put system user_rotation 0');
			adb(['pull', `/sdcard/${slug}.mp4`, `out/${run}/${slug}.mp4`], { stdio: 'ignore' });
			sh(`rm /sdcard/${slug}.mp4`);
			read();
			if (map.all.length && /日本語|中文|拼音|Japanese|Chinese/.test(map.all.map((n) => n.desc + n.text).join(' '))) await k.ime('en');
			map = null;
		}
	};
	return k;
});
