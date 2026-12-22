import editor from './editor.mjs';

/** The inline prediction and the menu of iOS, many times. */
const doc = (...content) => ({ type: 'doc', content: content.map((text) => ({ type: 'paragraph', ...(text && { content: [{ type: 'text', text }] }) })) });
const times = Array.from({ length: 8 }, (_, i) => i + 1);
export default {
	...editor,
	scenarios: times.flatMap((n) => [
		{ name: `prediction ${n}`, value: doc(''), async run(d, snap) {
			await d.focusEnd(); const t = Date.now(); await d.type('tomor', 90); await d.wait(2500); await snap('part of a word', Date.now() - t); await d.press('space'); await d.wait(1500); await snap('space');
		} },
		...(n % 2 ? [{ name: `menu ${n}`, value: doc('alpha beta', 'end'), async run(d, snap) {
			await d.selectWord('beta', 2); await d.wait(2000); await d.menu('Cut'); await snap('cut'); await d.paste('end', 3); await snap('paste');
		} }] : [])
	])
};
