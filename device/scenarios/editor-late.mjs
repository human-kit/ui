import editor from './editor.mjs';

/** Is a key that is not in the document late, or lost? The snapshot waits for 3 s without an event. */
const doc = { type: 'doc', content: [{ type: 'paragraph' }] };
export default {
	...editor,
	async setup(d) { await editor.setup(d); d.quiet = 3000; },
	scenarios: Array.from({ length: 14 }, (_, i) => i + 1).flatMap((n) => [
		{ name: `sends ${n}`, value: doc, submitOn: 'enter', async run(d, snap) { await d.focusEnd(); await d.type('send this'); await d.press('enter'); await snap('Enter'); } },
		{ name: `paragraph ${n}`, value: doc, async run(d, snap) { await d.focusEnd(); await d.type('one'); await d.press('enter'); await d.type('two'); await snap('typed'); } }
	])
};
