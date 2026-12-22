import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { startHost, wait } from './host.mjs';
import { session } from './appium.mjs';

const udid = process.env.UDID;
const host = await startHost('site');
const s = await session(udid);
await s.settings({ keyboardAutocorrection: true, keyboardPrediction: true });
const shot = (n) => execFileSync('xcrun', ['simctl', 'io', udid, 'screenshot', `out/${n}.png`], { stdio: 'ignore' });
const nodes = async () =>
	[...(await s.source()).matchAll(/<XCUIElementType(\w+) ([^>]*)>/g)].map(([, type, a]) => {
		const g = (n) => a.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1] ?? '';
		return { type, name: g('name'), label: g('label'), visible: g('visible') === 'true', x: +g('x'), y: +g('y'), w: +g('width'), h: +g('height') };
	});
const dump = async (n) => {
	const all = await nodes();
	shot(n);
	const list = all.filter((x) => (x.name || x.label) && x.type !== 'Application');
	writeFileSync(`out/${n}.txt`, list.map((x) => [x.type, x.name, '|', x.label, '|', x.x, x.y, x.w, x.h, x.visible].join(' ')).join('\n'));
	return all;
};
const mid = (n) => [Math.round(n.x + n.w / 2), Math.round(n.y + n.h / 2)];
const text = (value) => ({ type: 'doc', content: [{ type: 'paragraph', ...(value && { content: [{ type: 'text', text: value }] }) }] });
const act = (...lists) => s.call('POST', '/actions', { actions: lists.map((actions, i) => ({ type: 'pointer', id: `f${i}`, parameters: { pointerType: 'touch' }, actions })) });
const move = ([x, y], duration = 0) => ({ type: 'pointerMove', duration, x: Math.round(x), y: Math.round(y) });
const down = { type: 'pointerDown', button: 0 };
const up = { type: 'pointerUp', button: 0 };
const pause = (duration) => ({ type: 'pause', duration });

host.forget('x');
execFileSync('xcrun', ['simctl', 'openurl', udid, 'http://127.0.0.1:4700/new/index.html?run=x']);
await host.until(() => true, 90000, 'page');
const start = async (name, value) => { await host.command('mount', { name, value: text(value) }); await wait(500); const [x, y, w, h] = host.state.targets.content; await s.touches([[x + w - 30, y + h - 14 + 59]]); await wait(1800); };

await start('keys');
let all = await dump('keyboard-1');
const key = (c) => mid(all.find((n) => n.type === 'Key' && n.name.toLowerCase() === c));
const word = [...'abcde'];
const variants = {
	'pauses 35/30': () => act(word.flatMap((c) => [move(key(c)), down, pause(35), up, pause(30)])),
	'pauses 60/120': () => act(word.flatMap((c) => [move(key(c)), down, pause(60), up, pause(120)])),
	'slow move': () => act(word.flatMap((c) => [move(key(c), 40), down, pause(40), up])),
	'no pauses': () => act(word.flatMap((c) => [move(key(c)), down, pause(40), up])),
	'no move duration, down first': () => act(word.flatMap((c, i) => [...(i ? [pause(40)] : []), move(key(c)), down, pause(40), up])),
	'two fingers': () => act(word.flatMap((c, i) => (i % 2 ? [pause(0), pause(0), pause(80), pause(0)] : [move(key(c)), down, pause(80), up])), word.flatMap((c, i) => (i % 2 ? [move(key(c)), down, pause(80), up] : [pause(0), pause(0), pause(80), pause(0)]))),
	'one call for each key': async () => { for (const c of word) await act([move(key(c)), down, pause(30), up]); },
	'mobile: tap': async () => { for (const c of word) await s.run('mobile: tap', { x: key(c)[0], y: key(c)[1] }); }
};
for (const [name, run] of Object.entries(variants)) {
	await start(name);
	const t = Date.now();
	try { await run(); } catch (e) { console.log(name, 'ERROR', String(e).slice(0, 200)); }
	const ms = Date.now() - t;
	await host.settle(800);
	console.log(name, '|', ms, 'ms |', JSON.stringify(host.state.text), '|', host.state.log.filter((l) => /^beforeinput/.test(l)).join(', '));
}
await start('bar');
for (const c of 'tomor') await act([move(key(c)), down, pause(30), up]);
await wait(1200);
await dump('bar');
await start('menu', 'make this strong now');
const at = await host.command('point', { text: 'strong', offset: 3 });
await act([move([at[0], at[1] + 59]), down, pause(40), up, pause(80), down, pause(40), up]);
await wait(1500);
await dump('menu');
console.log('double tap', host.state.selection);
await start('mention', 'hi');
all = await dump('before-symbols');
await s.touches([mid(all.find((n) => n.name === 'more'))]);
await wait(800);
await dump('symbols');
for (let i = 0; i < 6; i++) {
	all = await nodes();
	const globe = all.find((n) => /^(next keyboard|emoji)$/i.test(n.name) || /next keyboard/i.test(n.label));
	console.log('globe', i, globe?.name, globe?.label, all.filter((n) => n.type === 'Key').length, 'keys');
	if (!globe) break;
	await s.touches([mid(globe)]);
	await wait(1800);
	await dump(`globe-${i}`);
}
process.exit(0);
