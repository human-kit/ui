import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { wait } from '../host.mjs';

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

/** An Android emulator that `android.sh` started, with Chrome and Gboard. */
export async function connect(host) {
	let map = null;
	let film = null;
	let filmFile = '';
	let asked = false;
	let added = false;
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
		for (const [query, title] of [['japanese', /^(日本語|Japanese)$/], ['chinese', /^(简体中文|Chinese \(Simplified\))$/]]) {
			sh(`am start -n ${GBOARD}/com.google.android.apps.inputmethod.latin.preference.SettingsActivity --activity-clear-task`);
			await wait(2500);
			try {
				await tapNode((n) => n.text === 'Languages', 'Languages'); await wait(1500);
				await tapNode((n) => /add keyboard/i.test(n.text), 'Add keyboard'); await wait(2500);
				await tapNode((n) => /search/i.test(n.text + n.desc + n.id), 'search'); await wait(1200);
				sh(`input text ${query}`); await wait(2000);
				await d.shot(`out/setup-${query}-1.png`);
				await tapNode((n) => title.test(n.text), String(title)); await wait(2500);
				await d.shot(`out/setup-${query}-2.png`);
				save(`setup-${query}`, nodes());
				// QWERTY in place of the 12 keys.
				if (query === 'japanese') try { await tapNode((n) => /^qwerty$/i.test(n.text), 'QWERTY', 2); await wait(800); await tapNode((n) => /^12 /.test(n.text), '12 keys', 2); await wait(800); } catch (e) { console.log(String(e)); }
				await d.shot(`out/setup-${query}-3.png`);
				await tapNode((n) => /^done$/i.test(n.text), 'Done'); await wait(2500);
				await d.shot(`out/setup-${query}-4.png`);
			} catch (e) { console.log('setup', query, String(e)); await d.shot(`out/setup-${query}-error.png`); }
		}
		sh('am start -n com.android.chrome/com.google.android.apps.chrome.Main'); await wait(2000);
		added = true;
	}
	const d = {
		quiet: 1200,
		scale: 2.625,
		origin: [0, 286],
		nodes,
		tapNode,
		async open(url, first) {
			map = null;
			if (first) sh('am force-stop com.android.chrome');
			sh(`am start -a android.intent.action.VIEW -d ${url} com.android.chrome`);
			await wait(first ? 6000 : 2500);
		},
		async opened() {
			d.scale = host.state.viewport.ratio;
			if (asked) return;
			asked = true;
			try { await wait(2000); await tapNode((n) => /no thanks/i.test(n.text), 'No thanks', 2); } catch {}
			await wait(1000);
		},
		/** Gboard learns the words of the user: this makes it forget them, and removes the added keyboards. */
		async resetKeyboard() { sh(`pm clear ${GBOARD}`); await wait(2500); added = false; map = null; },
		async touch([x, y], { count = 1, ms = 0 } = {}) {
			const at = `${Math.round(x)} ${Math.round(y)}`;
			sh(ms ? `input swipe ${at} ${at} ${ms}` : Array(count).fill(`input tap ${at}`).join('; '));
		},
		async move(from, to, { ms, hold }) {
			const [a, b] = [from, to].map((p) => p.map(Math.round).join(' '));
			if (!hold) return void sh(`input swipe ${a} ${b} ${ms}`);
			const steps = Math.max(4, Math.round(ms / 40));
			const path = Array.from({ length: steps }, (_, i) => `input motionevent MOVE ${from.map((v, k) => Math.round(v + ((to[k] - v) * (i + 1)) / steps)).join(' ')}`);
			sh([`input motionevent DOWN ${a}`, `sleep ${hold / 1000}`, ...path, `input motionevent UP ${b}`].join('; '));
		},
		async shot(file) { writeFileSync(file, adb(['exec-out', 'screencap', '-p'])); },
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
			await d.shot('out/accent-popup.png');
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
			if (!map) read();
			tap(await need('Emoji button', 'Switch to emoji keyboard')); await wait(2500);
			await d.shot('out/emoji-panel.png');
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
			if (language !== 'en' && !added) { await addKeyboards(); await d.focusEnd(); }
			const seen = [];
			for (let i = 0; i < 6; i++) {
				read();
				const now = d.language();
				seen.push(now.why);
				save(`ime-${language}-${i}`, map.all);
				await d.shot(`out/ime-${language}-${i}.png`);
				if (now.language === language) { if (i) await wait(3000); return; }
				const globe = map.all.find((n) => /next language|switch.*language|言語|语言/i.test(n.desc))?.at;
				const space = map.all.find((n) => n.id.includes('space'));
				if (globe) tap(globe); else if (space) sh(`input swipe ${space.at.join(' ')} ${space.at.join(' ')} 900`);
				await wait(1300);
			}
			throw new Error(`no keyboard ${language}: ${seen.join(' ; ')}`);
		},
		/** The language of the keyboard: the system knows it, and the keys tell it too. */
		language() {
			const subtype = sh('dumpsys input_method').match(/mCurrentSubtype=.*/g)?.at(-1) ?? '';
			const locale = subtype.match(/(?:languageTag|locale|mLocale)[=:]\s*"?([\w-]+)/i)?.[1] ?? '';
			const row = map.all.filter((n) => n.id.includes('key_pos')).map((n) => n.desc + n.text).join(' ');
			const why = `${subtype.slice(0, 160)} / ${row.slice(-120)}`;
			const language = /[ぁ-んァ-ヶ]|Japanese/.test(row) || /^ja/.test(locale) ? 'ja' : /[，]|Chinese|拼音|中文|语/.test(row) || /^(zh|cmn)/.test(locale) ? 'zh' : 'en';
			return { language, why };
		},
		async candidate() {
			const other = /设置|剪贴板|翻译|主题|键盘|模式|编辑|菜单|语音|設定|翻訳|手書き/;
			for (let i = 0; i < 6; i++) {
				const all = nodes().filter(ime);
				save('candidates', all);
				const n = all.find((n) => !n.id.startsWith('key_pos') && /^[\u4e00-\u9fff]{1,5}$/.test(n.desc || n.text) && !other.test(n.desc + n.text) && n.b[1] < 1660 && n.b[1] > 1300);
				if (n) {
					console.log('candidate', n.desc || n.text);
					tap(n.at); await wait(500); map = null;
					return;
				}
				await wait(800);
			}
			throw new Error('no candidate');
		},
		async commit() {
			const log = host.state.log.filter((l) => l.startsWith('composition'));
			if (log.length && !log.at(-1).startsWith('compositionend')) { map = null; await d.press('enter'); }
			await wait(300);
		},
		// A long press selects a word on Android.
		async selectWord(text, at) {
			await d.longPress(await d.point(text, at)); await wait(500);
		},
		async menu(name) { await tapNode((n) => n.text === name || n.desc === name, `menu ${name}`); await wait(500); },
		async paste(text, at) {
			await d.caret(text, at);
			const [x, y] = await d.point(text, at);
			await d.longPress([x + 25, y]); await wait(400);
			await d.shot('out/paste-menu.png');
			await tapNode((n) => n.text === 'Paste' && !ime(n), 'Paste');
			await wait(700);
		},
		async rotate(orientation) {
			sh(`settings put system accelerometer_rotation 0; settings put system user_rotation ${orientation === 'LANDSCAPE' ? 1 : 0}`);
			await wait(3000); map = null;
		},
		async hideKeyboard() { sh('input keyevent KEYCODE_BACK'); await wait(1200); map = null; },
		async startVideo(file) {
			film = spawn('adb', ['shell', 'screenrecord --bit-rate 1500000 --size 540x1200 --time-limit 175 /sdcard/film.mp4'], { stdio: 'ignore' });
			filmFile = `${file}.mp4`;
			await wait(400);
		},
		async stopVideo() {
			sh('pkill -INT screenrecord'); await wait(1200); film?.kill();
			adb(['pull', '/sdcard/film.mp4', filmFile], { stdio: 'ignore' });
			sh('rm /sdcard/film.mp4');
		},
		/** Puts the phone upright and the English keyboard back. */
		async reset() {
			sh('settings put system user_rotation 0');
			read();
			if (map.all.length && added && d.language().language !== 'en') await d.ime('en');
			map = null;
		}
	};
	return d;
}
