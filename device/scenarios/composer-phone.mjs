/** The hero of the Composer page on a phone: where the caret and the line of tools are while the keyboard is open. */
const where = `(() => {
	const v = visualViewport, root = document.querySelector('[data-composer-root]');
	const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top - v.offsetTop), Math.round(r.bottom - v.offsetTop)]; };
	const s = getSelection(); let caret = null;
	if (s.rangeCount) { const r = s.getRangeAt(0).getClientRects()[0] ?? s.focusNode.parentElement?.closest('p,li,pre')?.getBoundingClientRect() ?? s.focusNode.getBoundingClientRect?.(); if (r) caret = [Math.round(r.top - v.offsetTop), Math.round(r.bottom - v.offsetTop)]; }
	const content = root.querySelector('[data-composer-content]');
	return { seen: Math.round(v.height), window: innerHeight, scrollY: Math.round(scrollY), root: box(root), content: box(content), inside: [Math.round(content.scrollTop), content.clientHeight, content.scrollHeight], caret, tools: box(root.querySelector('[data-composer-toolbar]')), blocks: content.children.length, text: content.innerText.slice(-20) };
})()`;
export default {
	open: (d) => d.wait(4000),
	brief: (step) => JSON.stringify(step.extra),
	scenarios: [
		{ name: 'write lines', url: '/docs/composer', async run(d, snap) {
			const take = async (label) => { await d.wait(900); await snap(label, await d.eval(where)); };
			await d.eval('document.querySelector("[data-composer-root]").scrollIntoView({ block: "end" })'); await d.wait(600);
			await take('the composer at the bottom, no keyboard');
			await d.tap('[data-composer-content]'); await d.wait(2500); await d.keyboardShown?.();
			await take('keyboard open');
			for (let i = 1; i <= 8; i++) { await d.type('ab'); await d.press('enter'); if ([1, 3, 5, 8].includes(i)) await take(`${i} lines`); }
			await d.type('end'); await take('typed');
		} }
	]
};
