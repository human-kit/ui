import editor from './editor.mjs';

/** Enter while a word is a composition, many times: it shows how frequent a race is. */
const doc = { type: 'doc', content: [{ type: 'paragraph' }] };
const times = Array.from({ length: 10 }, (_, i) => i + 1);
export default {
	...editor,
	scenarios: times.flatMap((n) => [
		{ name: `paragraph ${n}`, value: doc, async run(d, snap) { await d.focusEnd(); await d.type('one'); await d.press('enter'); await d.type('two'); await snap('typed'); } },
		{ name: `slow paragraph ${n}`, value: doc, async run(d, snap) { await d.focusEnd(); await d.type('one', 200); await d.wait(1000); await d.press('enter'); await d.wait(1500); await d.type('two', 200); await snap('typed'); } },
		{ name: `list ${n}`, value: doc, async run(d, snap) { await d.focusEnd(); await d.symbol('-'); await d.press('space'); await d.type('milk'); await d.press('enter'); await d.type('eggs'); await snap('typed'); } },
		{ name: `sends ${n}`, value: doc, submitOn: 'enter', async run(d, snap) { await d.focusEnd(); await d.type('send this'); await d.press('enter'); await snap('Enter'); } }
	])
};
