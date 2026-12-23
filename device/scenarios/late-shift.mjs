import { spawn } from 'node:child_process';
import editor from './editor.mjs';
import { usbKeyboard } from '../usb.mjs';

// Many presses of Shift+Enter, and pairs of Shift+Enter and Enter, on a connected keyboard.
const doc = { type: 'doc', content: [{ type: 'paragraph' }] };
const record = `(() => {
	if (window.keys) return;
	window.keys = [];
	for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => window.keys.push([t.slice(3), e.key, e.code || '-', e.shiftKey ? 'shift' : '', Math.round(e.timeStamp), Math.round(performance.now())]), true);
})()`;
const read = `(() => { const s = window.__device.state(); return { sent: s.sent.length, blocks: s.doc.content.length, keys: window.keys.splice(0) }; })()`;
/** Work for all the processors of the phone, so that it is slow. */
const load = (n) => { const p = spawn('adb', ['shell', `for i in $(seq ${n}); do (while :; do :; done) & done; sleep 600; kill 0`], { stdio: 'ignore' }); return () => { p.kill(); spawn('adb', ['shell', 'pkill -f "while :"; pkill -9 -f "seq "'], { stdio: 'ignore' }); }; };
const late = (keys) => { const up = keys.findIndex(([t, k, c, s]) => t === 'up' && k === 'Enter' && c === 'Enter' && s), down = keys.findIndex(([t, k]) => t === 'down' && k === 'Enter'); return up >= 0 && down > up ? keys[down][5] - keys[up][5] : null; };

async function run(k, snap, { busy, pairs, count }) {
	const board = usbKeyboard();
	await k.wait(4000);
	const stop = busy ? load(busy) : null;
	const rows = [];
	try {
		const [x, y, w, h] = await k.rect('[data-composer-content]');
		await k.tap([x + w - 30, y + h - 14]); await k.wait(2500);
		await k.eval(record);
		await board.type('ok'); await k.wait(800);
		let before = await k.eval(read);
		const step = async (what, press) => {
			await press(); await k.wait(busy ? 1500 : 500);
			const now = await k.eval(read);
			const row = { what, sent: now.sent - before.sent, blocks: now.blocks - before.blocks, late: late(now.keys), keys: now.keys };
			rows.push(row); before = now; return row;
		};
		for (let i = 0; i < count; i++) {
			await step('letter', () => board.press('o'));
			if (pairs) await step('pair', async () => { await board.press('enter', true); await board.press('enter'); });
			else await step('shift', () => board.press('enter', true));
		}
	} finally { stop?.(); board.stop(); await k.wait(2500); }
	await snap('presses', rows);
}
const brief = ({ extra: rows }) => {
	if (!rows) return '';
	const all = rows.filter((r) => r.what !== 'letter');
	const list = (f) => all.filter(f).length;
	return `presses ${all.length} | results ${JSON.stringify(all.reduce((o, r) => { const key = `${r.what}${r.late === null ? '' : ' LATE'}: sent ${r.sent}, lines ${r.blocks}`; o[key] = (o[key] ?? 0) + 1; return o; }, {}))} | late ${list((r) => r.late !== null)}: ${all.filter((r) => r.late !== null).map((r) => r.late)} ms`;
};
export default {
	...editor,
	variants: ['old', 'new'].map((name) => ({ name, url: `/${name}/index.html` })),
	brief,
	scenarios: [
		{ name: 'Shift+Enter', pairs: false, busy: 0, count: 20 },
		{ name: 'Shift+Enter, slow phone', pairs: false, busy: 8, count: 40 },
		{ name: 'pairs', pairs: true, busy: 0, count: 10 },
		{ name: 'pairs, slow phone', pairs: true, busy: 8, count: 20 }
	].map((o) => ({ name: o.name, submitOn: 'enter', value: doc, only: ['android'], run: (k, snap) => run(k, snap, o) }))
};
