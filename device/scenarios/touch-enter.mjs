import editor from './editor.mjs';

const p = (text) => ({ type: 'paragraph', ...(text && { content: [{ type: 'text', text }] }) });
const doc = (...content) => ({ type: 'doc', content });
const enter = { submitOn: 'enter' };
const usb = async (k, run) => {
	const { usbKeyboard, simulatorKeyboard } = await import('../usb.mjs');
	const board = k.platform === 'ios' ? simulatorKeyboard() : usbKeyboard();
	await k.wait(4000);
	try {
		const [x, y, w, h] = await k.rect('[data-composer-content]');
		await k.tap([x + w - 30, y + h - 14]); await k.wait(2500);
		await k.eval(record); await k.shot(`out/connected-${Date.now() % 1e6}.png`);
		await run(board);
	} finally { board.stop(); await k.wait(2500); }
};
const record = `(() => {
	if (window.keys) { window.keys = []; return; }
	window.keys = [];
	for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => { const v = visualViewport; window.keys.push([t.slice(3), e.key, e.code, e.keyCode, e.shiftKey ? 'shift' : '', t === 'keydown' ? Math.round(v.height * v.scale) + '/' + innerHeight : ''].filter((x) => x !== '').join(' ')); }, true);
})()`;
const real = process.env.HARDWARE === 'true' || !process.env.IPAD && process.env.VERSION > 30;

/** `submitOn="enter"`: the Enter key of the keyboard on the screen, and of a real keyboard. */
export default {
	...editor,
	variants: ['old', 'new'].map((name) => ({ name, url: `/${name}/index.html` })),
	brief: (step) => editor.brief(step) + (step.extra ? ` keys ${JSON.stringify(step.extra)}` : ''),
	scenarios: [
		{ skip: process.env.HARDWARE === 'true' ? ['ios'] : [], name: 'screen: Enter', ...enter, value: doc(p()), async run(k, snap) {
			await k.focusEnd(); await k.type('one'); await k.press('enter'); await snap('Enter after a word'); await k.type('two '); await k.press('enter'); await snap('Enter after a space'); await k.press('enter'); await snap('Enter in an empty line'); await k.type('end'); await snap('typed'); await k.tapTarget('send'); await snap('send button'); await k.type(' x'); await snap('typed on');
		} },
		{ skip: process.env.HARDWARE === 'true' ? ['ios'] : [], name: 'screen: Enter in a list', ...enter, value: doc(p()), async run(k, snap) {
			await k.focusEnd(); await k.symbol('-'); await k.press('space'); await k.type('milk'); await k.press('enter'); await k.type('eggs'); await snap('two items'); await k.press('enter'); await k.press('enter'); await k.type('end'); await snap('out of the list');
		} },
		{ skip: process.env.HARDWARE === 'true' ? ['ios'] : [], name: 'screen: Enter in code and in a quote', ...enter, value: doc({ type: 'codeBlock', content: [{ type: 'text', text: 'let' }] }), async run(k, snap) {
			await k.focusEnd(); await k.type('x'); await k.press('enter'); await k.type('y'); await snap('code');
		} },
		{ skip: process.env.HARDWARE === 'true' ? ['ios'] : [], name: 'screen: Enter in a quote', ...enter, value: doc({ type: 'blockquote', content: [p('cite')] }), async run(k, snap) {
			await k.focusEnd(); await k.type('x'); await k.press('enter'); await k.type('y'); await snap('quote');
		} },
		{ skip: process.env.HARDWARE === 'true' ? ['ios'] : [], name: 'screen: Enter picks a mention', ...enter, value: doc(p()), async run(k, snap) {
			await k.focusEnd(); await k.symbol('@'); await k.type('bru'); await k.wait(400); await k.press('enter'); await snap('chip'); await k.type('ok'); await k.press('enter'); await snap('Enter');
		} },
		{ skip: process.env.HARDWARE === 'true' ? ['ios'] : [], name: 'screen: no send button', ...enter, hasSendButton: false, value: doc(p()), async run(k, snap) {
			await k.focusEnd(); await k.type('one'); await k.press('enter'); await snap('Enter after a word'); await k.type(' two '); await k.press('enter'); await snap('Enter after a space');
		} },
		{ skip: process.env.HARDWARE === 'true' ? ['ios'] : [], name: 'screen: composition', ...enter, value: doc(p('x')), async run(k, snap) {
			await k.focusEnd(); await k.ime('ja'); await k.type('nihongo', 120); await snap('composition'); await k.press('enter'); await snap('Enter commits'); await k.press('enter'); await snap('Enter'); await k.ime('en');
		} },
		{ name: 'real: Enter', ...enter, skip: real ? [] : ['ios'], value: doc(p()), run: (k, take) => usb(k, async (board) => {
			const snap = async (label) => take(label, await k.eval('window.keys.splice(0)'));
			await board.type('hi'); await snap('typed'); await board.press('enter'); await snap('Enter after a word'); await board.type(' x '); await board.press('enter'); await snap('Enter after a space');
			await board.press('enter', true); await snap('Shift+Enter'); await board.type('y'); await board.press('enter', true); await snap('Shift+Enter after a word'); await board.press('enter'); await snap('Enter in an empty line'); await board.press('keypadEnter'); await snap('keypad Enter');
		}) },
		{ name: 'real: Enter is the first key', ...enter, skip: real ? [] : ['ios'], value: doc(p('draft')), run: (k, take) => usb(k, async (board) => {
			const snap = async (label) => take(label, await k.eval('window.keys.splice(0)'));
			await board.press('enter'); await snap('Enter'); await board.press('enter'); await snap('Enter again');
		}) },
		{ name: 'real, then screen', ...enter, only: ['android'], value: doc(p()), run: (k, take) => usb(k, async (board) => {
			const snap = async (label) => take(label, await k.eval('window.keys.splice(0)'));
			await board.type('hi'); await snap('typed'); board.withScreen(); await k.tap('#info'); await k.wait(1000); await k.tap('[data-composer-content]'); await k.wait(2500); await k.press('enter'); await snap('Enter on the screen'); await k.type('ab'); await k.press('enter'); await snap('typed on the screen, Enter');
			await board.press('x'); await board.press('enter'); await snap('real x, real Enter');
		}) }
	]
};
