import { readFileSync } from 'node:fs';
import editor from './editor.mjs';

/**
 * The inline prediction of iOS in the new editor, the old editor and a plain contenteditable. Each
 * word is typed one time in a run, because the keyboard learns. `turn` in run.json moves the words
 * to the next kind of page, thus three runs give each word to each kind.
 */
const { turn = 0 } = JSON.parse(readFileSync('device/run.json', 'utf8'));
const words = 'tomor chocol restaur univers beautif tempera importan dictiona experien understa congratul immediat hospita basketb photogra vegetab governm developm environm informat particul communic techniqu professi compani neighbo breakfa yesterd elephan butterf calend secretar'.split(' ').slice(0, 30);
const kinds = ['new', 'old', 'plain'];
const doc = { type: 'doc', content: [{ type: 'paragraph' }] };
const plain = `(() => {
	document.querySelector('#plain')?.remove();
	const e = document.createElement('div');
	e.id = 'plain'; e.contentEditable = 'true';
	e.style.cssText = 'position:absolute;top:230px;left:8px;width:360px;height:90px;border:1px solid;font:20px/32px sans-serif;background:#fff';
	document.body.append(e);
})()`;
export default {
	...editor,
	variants: [{ name: 'page', url: '/new/index.html' }],
	scenarios: words.map((word, i) => {
		const kind = kinds[(i + turn) % 3];
		return { name: `${kind} ${word}`, url: `/${kind === 'old' ? 'old' : 'new'}/index.html`, value: doc, async run(d, snap) {
			const read = () => d.eval(`document.querySelector('${kind === 'plain' ? '#plain' : '[data-composer-content]'}').innerText.trim()`);
			if (kind === 'plain') { await d.eval(plain); await d.tap([60, 255]); await d.keyboardShown?.(); await d.wait(800); }
			else await d.focusEnd();
			await d.type(word, 90); await d.wait(2500); await snap('part of a word', await read());
			await d.press('space'); await d.wait(1500); await snap('space', await read());
			if (kind === 'plain') await d.eval(`document.querySelector('#plain').remove()`);
		} };
	})
};
