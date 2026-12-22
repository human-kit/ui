import editor from './editor.mjs';

/**
 * The inline prediction of iOS. The keyboard learns a word that stays without its prediction, thus
 * each word of this file is typed one time, and the new editor goes first.
 */
const words = 'tomor chocol restaur univers beautif tempera importan dictiona experien understa congratul immediat hospita basketb photogra vegetab'.split(' ');
let used = 0;
const doc = { type: 'doc', content: [{ type: 'paragraph' }] };
export default {
	...editor,
	variants: ['new', 'old', 'new', 'old'].map((name) => ({ name, url: `/${name}/index.html` })),
	scenarios: [1, 2, 3, 4].map((n) => ({ name: `word ${n}`, value: doc, async run(d, snap) {
		const word = words[used++ % words.length];
		await d.focusEnd(); await d.type(word, 90); await d.wait(2500); await snap('part of a word'); await d.press('space'); await d.wait(1500); await snap('space');
		await d.type('ok'); await snap('typed on'); await d.press('delete'); await snap('one delete');
	} }))
};
