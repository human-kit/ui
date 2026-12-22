import editor from './editor.mjs';

/** Double taps on iOS, in the editor and in a plain contenteditable with no script: the control. */
const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'make this strong now' }] }] };
const times = Array.from({ length: 10 }, (_, i) => i + 1);
const plain = `(() => {
	document.querySelector('#plain')?.remove();
	const e = document.createElement('div');
	e.id = 'plain'; e.contentEditable = 'true'; e.textContent = 'make this strong now';
	e.style.cssText = 'position:absolute;top:270px;left:8px;width:360px;height:90px;border:1px solid;font:16px/24px sans-serif;background:#fff';
	document.body.append(e);
	const r = document.createRange(); r.setStart(e.firstChild, 13); r.collapse(true);
	const b = r.getBoundingClientRect(); return [b.left, b.top + b.height / 2];
})()`;
const selection = `(() => { const s = getSelection(); return s.anchorOffset + '-' + s.focusOffset + ' ' + String(s); })()`;
export default {
	...editor,
	scenarios: times.flatMap((n) => [
		{ name: `editor ${n}`, value: doc, async run(d, snap) {
			await d.eval(`document.querySelector('#plain')?.remove()`);
			await d.focusEnd(); await d.wait(1000); await d.doubleTap(await d.point('strong', 3)); await d.wait(1000); await snap('selected', await d.eval(selection));
		} },
		{ name: `plain ${n}`, value: doc, async run(d, snap) {
			const at = await d.eval(plain); await d.tap([350, 345]); await d.wait(1300); await d.doubleTap(at); await d.wait(1000); await snap('selected', await d.eval(selection));
		} }
	])
};
