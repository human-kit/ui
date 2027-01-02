// Types in the composer with the on-screen keyboard of an Android emulator, and checks the document.
// `android.sh` starts the emulator and this file. The page tests cannot do this: a browser that a
// test drives gets key events, and the keyboard of a phone sends compositions and changes the DOM.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer } from 'vite';

const PORT = 4700;
const CHROME = 'com.android.chrome';
const KEYBOARD = 'com.google.android.inputmethod.latin';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const adb = (...args) =>
	execFileSync('adb', args, {
		maxBuffer: 1e8,
		timeout: 120_000,
		stdio: ['ignore', 'pipe', 'pipe']
	});
const shell = (command) => adb('shell', command).toString();

mkdirSync('out', { recursive: true });
const server = await createServer({
	root: import.meta.dirname,
	configFile: false,
	plugins: [svelte({ configFile: '../../svelte.config.js' })],
	server: { host: '127.0.0.1', port: PORT, strictPort: true }
});
await server.listen();

// The page, through the debugger of Chrome.
adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote');
async function openPage() {
	shell(`am force-stop ${CHROME}`);
	for (let i = 0; i < 90; i++) {
		// A browser that just started can lose the first address.
		if (i % 30 === 0)
			shell(`am start -a android.intent.action.VIEW -d http://127.0.0.1:${PORT}/ ${CHROME}`);
		await wait(1000);
		try {
			const tabs = await (await fetch('http://127.0.0.1:9222/json')).json();
			const tab = tabs.find((t) => t.type === 'page' && t.url.includes(`:${PORT}`));
			const socket = new WebSocket(tab.webSocketDebuggerUrl);
			await new Promise((resolve, reject) =>
				Object.assign(socket, { onopen: resolve, onerror: reject })
			);
			const page = connect(socket);
			for (let j = 0; j < 60; j++) {
				if (await page('!!window.device')) return page;
				await wait(500);
			}
		} catch {
			// Chrome is not ready.
		}
	}
	throw new Error('Chrome did not open the page.');
}
function connect(socket) {
	const answers = new Map();
	let id = 0;
	socket.onmessage = ({ data }) => {
		const answer = JSON.parse(data);
		answers.get(answer.id)?.(answer);
		answers.delete(answer.id);
	};
	return (expression) =>
		new Promise((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error(`No answer: ${expression}`)), 20_000);
			answers.set(++id, ({ result, error }) => {
				clearTimeout(timer);
				if (error || result.exceptionDetails)
					reject(new Error(error?.message ?? result.exceptionDetails.exception?.description));
				else resolve(result.result.value);
			});
			socket.send(
				JSON.stringify({
					id,
					method: 'Runtime.evaluate',
					params: { expression, returnByValue: true, awaitPromise: true }
				})
			);
		});
}
let page = await openPage();
const device = (name, ...args) =>
	page(`device.${name}(${args.map((arg) => JSON.stringify(arg) ?? 'undefined').join()})`);

// The screen, with real touches.
/** The elements of all the windows, with the keys of the keyboard. */
function elements() {
	shell('uiautomator dump --windows /sdcard/ui.xml > /dev/null 2>&1; true');
	return [...shell('cat /sdcard/ui.xml; true').matchAll(/<node [^>]*>/g)].map(([tag]) => {
		const get = (name) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? '';
		const [left, top, right, bottom] = get('bounds').match(/-?\d+/g).map(Number);
		return {
			app: get('package'),
			id: get('resource-id'),
			name: get('content-desc') || get('text'),
			at: [(left + right) >> 1, (top + bottom) >> 1]
		};
	});
}
const touch = (at) => shell(`input tap ${at.map(Math.round).join(' ')}`);
async function touchElement(what, test) {
	for (let i = 0; i < 6; i++) {
		const found = elements().find(test);
		if (found) return void touch(found.at);
		await wait(500);
	}
	throw new Error(`Not on the screen: ${what}`);
}

/** Where the page starts on the screen, in pixels of the screen. */
let origin = [0, 286];
async function tap([x, y]) {
	const { scale, top } = await device('view');
	touch([x * scale + origin[0], (y - top) * scale + origin[1]]);
	await wait(400);
}
async function findOrigin() {
	const { width, top, bottom, scale } = await device('view');
	const at = [width / 2, top + (bottom - top) / 3];
	for (let i = 0; i < 5; i++) {
		await device('catchTouch');
		await tap(at);
		const got = await page('device.touched');
		await wait(300);
		if (!got) continue;
		const error = got.map((value, axis) => value - at[axis]);
		origin = origin.map((value, axis) => value - error[axis] * scale);
		if (Math.hypot(...error) < 2) return;
	}
	throw new Error('The touches do not arrive at the page.');
}
async function tapBox(selector, text) {
	for (let i = 0; i < 25; i++) {
		const box = await device('box', selector, text);
		if (box) return void (await tap([box[0] + box[2] / 2, box[1] + box[3] / 2]));
		await wait(200);
	}
	throw new Error(`Not in the page: ${selector} ${text ?? ''}`);
}

// The keyboard.
let keys = {};
function readKeys() {
	keys = {};
	for (const { app, name, at } of elements())
		if (app === KEYBOARD && name) keys[name.length === 1 ? name.toLowerCase() : name] ??= at;
}
async function key(...names) {
	for (let i = 0; i < 6; i++) {
		const name = names.find((candidate) => keys[candidate]);
		if (name) return keys[name];
		await wait(i * 300);
		readKeys();
	}
	throw new Error(`No key ${names}: ${Object.keys(keys).join(' ')}`);
}
/** `gap` is the time between two keys, in seconds. A correction needs one. */
async function type(text, gap = 0) {
	const taps = [];
	for (const char of text)
		taps.push(`input tap ${(await key(char === ' ' ? 'Space' : char)).join(' ')}`);
	shell(taps.join(gap ? `; sleep ${gap}; ` : '; '));
	await wait(300);
}
async function press(name) {
	touch(await key(...(name === 'Enter' ? ['Enter', 'Send', 'Next', 'Done'] : [name])));
	await wait(300);
}
async function symbol(...names) {
	touch(await key('Symbol keyboard'));
	await wait(500);
	keys = {};
	touch(await key(...names));
	await wait(500);
	keys = {};
	const letters = ['Letter keyboard', 'Letters keyboard', 'Alphabet keyboard', 'Letters'];
	await key('q', ...letters);
	if (!keys.q) touch(keys[letters.find((name) => keys[name])]);
	await wait(500);
	keys = {};
}

// The checks.
async function until(what, test) {
	let last;
	for (const end = Date.now() + 8000; Date.now() < end; await wait(200))
		if ((last = await test()) === true) return;
	throw new Error(`${what}\n      got: ${last}`);
}
/** The keyboard writes the first letter of a sentence as a capital or not: the case is not compared. */
const expectDoc = (want) =>
	until(`expected: ${want}`, async () => {
		const { doc, text, shown, errors } = await device('state');
		if (errors.length) return `an error in the page: ${errors}`;
		if (doc.toLowerCase() !== want) return doc;
		return text === shown || `${doc}, but the screen shows: ${shown}`;
	});
const expectSent = (...want) =>
	until(`expected to send: ${JSON.stringify(want)}`, async () => {
		const sent = JSON.stringify((await device('state')).sent).toLowerCase();
		return sent === JSON.stringify(want) || sent;
	});
/** The keyboard must not cover the end of the composer. */
const expectTools = (when) =>
	until(`expected the tools over the keyboard ${when}`, async () => {
		const [, top, , height] = await device('box', '[data-send]');
		const { bottom } = await device('view');
		return top + height <= bottom + 1 || `tools at ${top + height}, the keyboard at ${bottom}`;
	});

async function start(value) {
	keys = {};
	await device('mount', value);
	await wait(300);
	await findOrigin();
	// A touch while the keyboard of the last scenario closes does not open it again.
	for (let i = 0; !keys.q; i++) {
		if (i === 4) throw new Error('The keyboard does not open.');
		await tapBox('[data-composer-content]');
		await wait(1500);
		readKeys();
	}
	await until('expected the focus', async () => (await device('state')).focused);
}
const doc = (...content) => ({ type: 'doc', content });
const paragraph = (...content) => ({ type: 'paragraph', content });
const text = (value) => ({ type: 'text', text: value });
const ana = { type: 'mention', attrs: { trigger: '@', id: 'Ana', label: 'Ana', data: null } };

const scenarios = {
	'words without a pause': async () => {
		await start();
		await type('the quick brown fox jumps over the lazy dog and runs');
		await expectDoc('p(the quick brown fox jumps over the lazy dog and runs)');
	},
	'a correction and a suggestion': async () => {
		await start();
		await type('i saw teh', 0.09);
		await press('Space');
		await expectDoc('p(i saw the )');
		await type('tomor', 0.09);
		await wait(700);
		await touchElement(
			'the suggestion',
			({ app, id, name }) =>
				app === KEYBOARD && !id.includes('key_pos') && name.toLowerCase() === 'tomorrow'
		);
		await expectDoc('p(i saw the tomorrow )');
		await type('ok');
		await expectDoc('p(i saw the tomorrow ok)');
	},
	'delete across a mention': async () => {
		await start(doc(paragraph(text('Hi '), ana, text(' ok'))));
		await device('caret', ' o');
		await press('Delete');
		await expectDoc('p(hi [@ana] k)');
		await press('Delete');
		await expectDoc('p(hi [@ana]k)');
		await press('Delete');
		await expectDoc('p(hi k)');
		await type('o');
		await expectDoc('p(hi ok)');
	},
	'a list': async () => {
		await start();
		await symbol('Dash', '-');
		await press('Space');
		await expectDoc('ul(li(p()))');
		await type('milk');
		await press('Enter');
		await type('eggs');
		await expectDoc('ul(li(p(milk))li(p(eggs)))');
		await press('Enter');
		await press('Enter');
		await type('end');
		await expectDoc('ul(li(p(milk))li(p(eggs)))p(end)');
	},
	'Enter adds a line and the button sends': async () => {
		await start();
		await type('one');
		await press('Enter');
		await expectDoc('p(one)p()');
		await type('two');
		await expectDoc('p(one)p(two)');
		await expectSent();
		await tapBox('[data-send]');
		await expectSent('one\ntwo');
	},
	'a mention from the list': async () => {
		await start();
		await type('hi ');
		await symbol('At', '@');
		await type('lu');
		await tapBox('[role="option"]', 'Luis');
		await expectDoc('p(hi [@luis] )');
		await type('ok');
		await expectDoc('p(hi [@luis] ok)');
		for (let i = 0; i < 4; i++) await press('Delete');
		await expectDoc('p(hi )');
	},
	'a mention with Enter': async () => {
		await start();
		await symbol('At', '@');
		await type('bru');
		await wait(400);
		await press('Enter');
		await expectDoc('p([@bruno] )');
		await expectSent();
	},
	'the tools stay over the keyboard': async () => {
		// The message fills the space over the keyboard before the last word.
		const lines = Array.from({ length: 9 }, (_, i) => `line ${i + 1}`);
		await start(doc(...lines.map((line) => paragraph(text(line)))));
		await device('caret', 'line 9');
		let want = lines.map((line) => `p(${line})`).join('');
		for (const word of ['one', 'two', 'three', 'four', 'five', 'six']) {
			await press('Enter');
			await type(word);
			want += `p(${word})`;
			await expectDoc(want);
			await expectTools(`after "${word}"`);
		}
	}
};

let failed = 0;
for (const [name, run] of Object.entries(scenarios)) {
	const started = Date.now();
	// The emulator can lose a touch, so a scenario that fails runs one more time.
	for (const attempt of [1, 2]) {
		let error;
		try {
			await run();
		} catch (caught) {
			error = caught;
		}
		const file = `${name.replaceAll(' ', '-')}-${attempt}`;
		writeFileSync(`out/${file}.png`, adb('exec-out', 'screencap', '-p'));
		const time = `${Math.round((Date.now() - started) / 1000)} s`;
		if (!error) {
			console.log(`${attempt === 1 ? 'ok   ' : 'ok on the second attempt'} ${name} (${time})`);
			break;
		}
		console.log(`FAILED ${name}, attempt ${attempt} (${time})\n   ${error.message}`);
		if (attempt === 2) failed++;
		page = await openPage();
	}
}
console.log(failed ? `${failed} failed` : 'All passed');
process.exit(failed ? 1 : 0);
