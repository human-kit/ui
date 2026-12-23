/** The demos of the Composer page on a phone: do the caret and the line of tools stay visible while the text grows? */
const CHAT = `(() => {
	const root = document.querySelector('#it');
	document.body.append(root);
	Object.assign(root.style, { position: 'fixed', inset: 'auto 0 0 0', zIndex: 99 });
})()`;
// The default of Chrome: the keyboard covers the page, and the window does not shrink.
const COVER = `document.querySelector('meta[name=viewport]').content = 'width=device-width, initial-scale=1'`;
const ATTACH = `(() => {
	const data = new DataTransfer(), c = document.createElement('canvas'); c.width = c.height = 40;
	c.getContext('2d').fillRect(0, 0, 40, 40);
	const bytes = Uint8Array.from(atob(c.toDataURL().split(',')[1]), (x) => x.charCodeAt(0));
	data.items.add(new File([bytes], 'photo.png', { type: 'image/png' }));
	document.querySelector('#it [data-composer-content]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
})()`;
// The boxes are as the browser gives them. iOS and Android count the offset of the viewport in a different way.
const where = `(() => {
	const v = visualViewport, root = document.querySelector('#it');
	const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
	const s = getSelection(); let caret = null;
	if (s.rangeCount && root.contains(s.focusNode)) {
		const r = s.getRangeAt(0).getClientRects()[0] ?? (s.focusNode.nodeType === 1 ? s.focusNode : s.focusNode.parentElement).getBoundingClientRect();
		caret = [Math.round(r.top), Math.round(r.bottom)];
	}
	const content = root.querySelector('[data-composer-content]');
	return { view: [v.height, v.offsetTop, v.pageTop].map(Math.round), window: innerHeight, scroll: Math.round(scrollY), root: box(root), content: box(content), inside: [content.scrollTop, content.clientHeight, content.scrollHeight].map(Math.round), caret, tools: box(root.lastElementChild), list: box(document.querySelector('[data-mention-content], [role=listbox]:not(nav *)')), blocks: content.children.length };
})()`;

function lines({ demo = `document.querySelector('[data-composer-root]')`, setup = [], extra }) {
	return async (d, snap) => {
		const take = async (label) => { await d.wait(900); await snap(label, await d.eval(where)); };
		await d.eval(`(${demo}).id = 'it'`);
		for (const code of setup) await d.eval(code);
		await d.eval(`document.querySelector('#it').scrollIntoView({ block: 'center' })`);
		await d.wait(600);
		await d.tap('#it [data-composer-content]'); await d.wait(2500); await d.keyboardShown?.();
		await take('1 line');
		for (let i = 1; i <= 20; i++) {
			await d.type('ab');
			if ([4, 9, 20].includes(i)) await take(`${i} lines`);
			if (extra && i === 9) { await extra(d, take); return; }
			if (i < 20) await d.press('enter');
		}
		await d.eval(`document.querySelector('#it [data-composer-content]').scrollTop = 0`);
		await d.type('c'); await take('scrolled to the top, then typed');
	};
}
const attachment = async (d, take) => { await d.eval(ATTACH); await d.wait(1500); await take('9 lines and an attachment'); await d.press('enter'); await d.type('ab'); await take('typed on'); };
const mention = async (d, take) => { await d.type(' '); await d.eval(`document.querySelector('#it [aria-label="Mention a person"]').click()`); await d.wait(800); await take('9 lines and the list'); };
// The driver opens a page again only when the address changes.
const url = (name) => `/docs/composer?${name}`;
export default {
	open: (d) => d.wait(4000),
	brief: (step) => JSON.stringify(step.extra),
	scenarios: [
		{ name: 'page', url: url('page'), run: lines({}) },
		{ name: 'covered page', only: ['android'], url: url('covered'), run: lines({ setup: [COVER] }) },
		{ name: 'page, attachment', url: url('attachment'), run: lines({ extra: attachment }) },
		{ name: 'page, mention list', url: url('mention'), run: lines({ demo: `document.querySelector('[aria-label="Mention a person"]').closest('[data-composer-root]')`, extra: mention }) },
		{ name: 'chat', url: url('chat'), run: lines({ setup: [CHAT] }) },
		{ name: 'covered chat', only: ['android'], url: url('covered-chat'), run: lines({ setup: [COVER, CHAT] }) }
	]
};
