import editor from './editor.mjs';

const p = (text) => ({ type: 'paragraph', ...(text && { content: [{ type: 'text', text }] }) });
const doc = (...content) => ({ type: 'doc', content });
const enter = { submitOn: 'enter' };
const usb = async (k, run) => {
	const { usbKeyboard } = await import('../usb.mjs');
	const board = usbKeyboard();
	await k.wait(4000);
	try { await k.focusEnd(); await run(board); } finally { board.stop(); await k.wait(2500); }
};

/** `submitOn="enter"`: the Enter key of the keyboard on the screen, and of a real keyboard. */
export default {
	...editor,
	scenarios: [
		{ name: 'screen: Enter', ...enter, value: doc(p()), async run(k, snap) {
			await k.focusEnd(); await k.type('one'); await k.press('enter'); await snap('Enter after a word'); await k.type('two '); await k.press('enter'); await snap('Enter after a space'); await k.press('enter'); await snap('Enter in an empty line'); await k.type('end'); await snap('typed'); await k.tapTarget('send'); await snap('send button'); await k.type(' x'); await snap('typed on');
		} },
		{ name: 'screen: Enter in a list', ...enter, value: doc(p()), async run(k, snap) {
			await k.focusEnd(); await k.symbol('-'); await k.press('space'); await k.type('milk'); await k.press('enter'); await k.type('eggs'); await snap('two items'); await k.press('enter'); await k.press('enter'); await k.type('end'); await snap('out of the list');
		} },
		{ name: 'screen: Enter in code and in a quote', ...enter, value: doc({ type: 'codeBlock', content: [{ type: 'text', text: 'let' }] }), async run(k, snap) {
			await k.focusEnd(); await k.type('x'); await k.press('enter'); await k.type('y'); await snap('code');
		} },
		{ name: 'screen: Enter in a quote', ...enter, value: doc({ type: 'blockquote', content: [p('cite')] }), async run(k, snap) {
			await k.focusEnd(); await k.type('x'); await k.press('enter'); await k.type('y'); await snap('quote');
		} },
		{ name: 'screen: Enter picks a mention', ...enter, value: doc(p()), async run(k, snap) {
			await k.focusEnd(); await k.symbol('@'); await k.type('bru'); await k.wait(400); await k.press('enter'); await snap('chip'); await k.type('ok'); await k.press('enter'); await snap('Enter');
		} },
		{ name: 'screen: no send button', ...enter, hasSendButton: false, value: doc(p()), async run(k, snap) {
			await k.focusEnd(); await k.type('one'); await k.press('enter'); await snap('Enter after a word'); await k.type(' two '); await k.press('enter'); await snap('Enter after a space');
		} },
		{ name: 'screen: composition', ...enter, skip: ['macos'], value: doc(p('x')), async run(k, snap) {
			await k.focusEnd(); await k.ime('ja'); await k.type('nihongo', 120); await snap('composition'); await k.press('enter'); await snap('Enter commits'); await k.press('enter'); await snap('Enter'); await k.ime('en');
		} },
		{ name: 'real: Enter', ...enter, only: ['android'], value: doc(p()), run: (k, snap) => usb(k, async (board) => {
			await board.type('hi'); await snap('typed'); await board.press('enter'); await snap('Enter after a word'); await board.type(' x '); await board.press('enter'); await snap('Enter after a space');
			await board.press('enter', true); await snap('Shift+Enter'); await board.type('y'); await board.press('enter', true); await snap('Shift+Enter after a word'); await board.press('enter'); await snap('Enter in an empty line'); await board.press('keypadEnter'); await snap('keypad Enter');
		}) },
		{ name: 'real: Enter is the first key', ...enter, only: ['android'], value: doc(p('draft')), run: (k, snap) => usb(k, async (board) => {
			await board.press('enter'); await snap('Enter'); await board.press('enter'); await snap('Enter again');
		}) },
		{ name: 'real, then screen', ...enter, only: ['android'], value: doc(p()), run: (k, snap) => usb(k, async (board) => {
			await board.type('hi'); await k.focusEnd(); await k.wait(1500); await k.type('ab'); await snap('typed on the screen'); await k.press('enter'); await snap('Enter on the screen');
		}) }
	]
};
