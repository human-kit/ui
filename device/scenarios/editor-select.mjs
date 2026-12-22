import editor from './editor.mjs';

/** iOS: a double tap on a word many times, a suggestion for an old word, and keys in landscape. */
const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = { type: 'doc', content: [p('make this strong now')] };
const times = [1, 2, 3, 4, 5];
export default {
	...editor,
	scenarios: [
		...times.map((n) => ({ name: `double tap ${n}`, value: doc, async run(d, snap) { await d.focusEnd(); await d.wait(1000); await d.doubleTap(await d.point('strong', 3)); await snap('selected'); await d.tapTarget('bold'); await snap('bold'); } })),
		...times.map((n) => ({ name: `double tap without focus ${n}`, value: doc, async run(d, snap) { await d.doubleTap(await d.point('strong', 3)); await d.wait(1500); await snap('selected'); } })),
		{ name: 'replace a word with a suggestion', value: { type: 'doc', content: [p('see you tomorow ok')] }, async run(d, snap) {
			await d.focusEnd(); await d.wait(800); await d.tap(await d.point('tomorow', 4)); await d.wait(1500); await d.lab?.dump('replace'); await snap('caret at the word'); await d.suggestion('tomorrow'); await snap('took the suggestion');
		} },
		{ name: 'keys in landscape', value: doc, async run(d, snap) {
			await d.focusEnd(); await d.type('x'); await d.rotate('LANDSCAPE'); await d.lab?.dump('landscape'); await d.type('y'); await snap('type');
			const [x, y] = await d.lab.need('y'); await d.lab.s.run('mobile: tap', { x, y }); await snap(`tap ${x},${y}`); await d.rotate('PORTRAIT'); await snap('portrait');
		} }
	]
};
