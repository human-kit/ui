const text = (value, ...marks) => ({ type: 'text', text: value, ...(marks.length && { marks: marks.map((type) => ({ type })) }) });
const p = (...content) => ({ type: 'paragraph', ...(content.length && { content: content.map((c) => (typeof c === 'string' ? text(c) : c)) }) });
const doc = (...content) => ({ type: 'doc', content });
const chip = (label) => ({ type: 'mention', attrs: { trigger: '@', id: `user:${label}`, label, data: null } });

/** `k` is the device, and `snap` saves the state and a screenshot after a step. */
const scenarios = [
	{ name: 'fast typing', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('the quick brown fox jumps over the lazy dog'); await snap('typed');
		await k.type(' and runs'); await snap('typed more');
	} },
	{ name: 'autocorrect', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('i saw teh', 90); await snap('before the space'); await k.press('space'); await snap('after the space');
		await k.press('delete'); await snap('one delete'); await k.type(' becuase ', 90); await snap('second word');
	} },
	{ name: 'suggestion', skip: ['macos'], value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('tomor', 90); await snap('part of a word'); await k.suggestion('tomorrow'); await snap('took the suggestion'); await k.type('ok'); await snap('typed on');
	} },
	{ name: 'inline prediction', only: ['ios'], value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('tomor', 90); await k.wait(1500); await snap('part of a word'); await k.press('space'); await snap('space'); await k.type('ok'); await snap('typed on'); await k.press('delete'); await snap('one delete');
	} },
	{ name: 'accents by long press', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('caf'); await k.accent('e', 'é'); await snap('long press'); await k.type(' ok'); await snap('typed on'); await k.press('delete'); await snap('one delete');
	} },
	{ name: 'dead keys', only: ['macos'], value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.dead('e', 'e'); await snap('acute e'); await k.dead('u', 'u'); await snap('diaeresis u'); await k.dead('n', 'x'); await snap('tilde and x');
		await k.dead('e', 'space'); await snap('acute and space'); await k.deadOnly('e'); await k.press('delete'); await snap('acute, then delete'); await k.type('ok'); await snap('typed on');
	} },
	{ name: 'emoji', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('hi '); await k.emoji(); await snap('one emoji'); await k.press('delete'); await snap('one delete'); await k.type('ok'); await snap('typed on');
	} },
	{ name: 'hold to delete', value: doc(p('first paragraph here'), p('hello ', chip('Ana'), ' some words'), p('the last paragraph has more words than the others')), async run(k, snap) {
		await k.caret('others', 6); await k.hold('delete', 1500); await snap('1.5 s'); await k.hold('delete', 6000); await snap('6 s more'); await k.type('ok'); await snap('typed on');
	} },
	{ name: 'delete across a chip', value: doc(p('Hi ', chip('Ana'), ' ok')), async run(k, snap) {
		await k.caret(' ok', 1); await k.press('delete'); await snap('the space'); await k.press('delete'); await snap('the chip'); await k.press('delete'); await snap('before the chip'); await k.type('there'); await snap('typed on');
	} },
	{ name: 'type next to a chip', value: doc(p(chip('Ana'), chip('Luz'))), async run(k, snap) {
		await k.focusEnd(); await k.type('ok'); await snap('after two chips'); await k.press('delete'); await k.press('delete'); await snap('two deletes'); await k.press('delete'); await snap('a chip'); await k.type('yes'); await snap('typed on');
	} },
	{ name: 'delete at the start of a block', value: doc(p('one'), p('two'), p()), async run(k, snap) {
		await k.caret('two', 0); await k.press('delete'); await snap('joined'); await k.type('and'); await snap('typed'); await k.focusEnd(); await k.press('delete'); await snap('empty last block'); await k.type('end'); await snap('typed at the end');
	} },
	{ name: 'correction in the middle of a word', value: doc(p('we recieve mail today')), async run(k, snap) {
		await k.caret('recieve', 4); await k.press('delete'); await snap('delete'); await k.caret('receve', 4); await k.type('i'); await snap('letter'); await k.caret('mail', 2); await k.type('xy'); await k.press('delete'); await k.press('delete'); await snap('two letters in and out');
		await k.tapText('today', 2); await snap('tap on a word'); await k.type('s'); await snap('typed there');
	} },
	{ name: 'replace a word with a suggestion', skip: ['macos'], value: doc(p('see you tomorow ok')), async run(k, snap) {
		await k.tapText('tomorow', 7); await k.wait(1200); await snap('caret at the word'); await k.suggestion('tomorrow'); await snap('took the suggestion');
	} },
	{ name: 'Enter and Shift+Enter', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('one'); await k.press('enter'); await snap('Enter'); await k.type('two'); await k.shiftEnter(); await snap('Shift+Enter'); await k.type('three'); await snap('typed');
		await k.caret('one|One', 1); await k.press('enter'); await snap('Enter in a word'); await k.press('delete'); await snap('delete');
	} },
	{ name: 'Enter sends', value: doc(p()), submitOn: 'enter', async run(k, snap) {
		await k.focusEnd(); await k.type('send this'); await k.press('enter'); await snap('Enter'); await k.type('x'); await snap('typed on');
	} },
	{ name: 'list', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.symbol('-'); await k.press('space'); await snap('list from text'); await k.type('milk'); await k.press('enter'); await k.type('eggs'); await snap('two items'); await k.press('enter'); await snap('empty item'); await k.press('enter'); await snap('out of the list'); await k.type('end'); await snap('typed');
		await k.tapTarget('list'); await snap('list button'); await k.caret('End|end', 0); await k.press('delete'); await snap('delete at the start of the item');
	} },
	{ name: 'select and bold', value: doc(p('make this strong now')), async run(k, snap) {
		await k.selectWord('strong', 3); await snap('word selected'); await k.tapTarget('bold'); await snap('bold'); await k.type('big'); await snap('typed over it'); await k.focusEnd(); await k.tapTarget('bold'); await k.type(' yes'); await snap('bold at the caret'); await k.tapTarget('bold'); await k.type(' no'); await snap('bold off');
	} },
	{ name: 'copy, cut and paste', value: doc(p('alpha ', text('beta', 'bold'), ' gamma'), p('end')), async run(k, snap) {
		await k.selectWord('beta', 2); await k.menu('Copy'); await snap('copy'); await k.paste('end', 3); await snap('paste'); await k.selectWord('gamma', 2); await k.menu('Cut'); await snap('cut'); await k.paste('alpha', 5); await snap('paste 2'); await k.type('z'); await snap('typed on');
	} },
	{ name: 'undo and redo', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('alpha beta'); await k.wait(700); await k.type(' gamma'); await snap('typed'); await k.tapTarget('undo'); await snap('undo'); await k.tapTarget('undo'); await snap('undo 2'); await k.tapTarget('redo'); await snap('redo'); await k.type('x'); await snap('typed on'); await k.tapTarget('undo'); await snap('undo 3');
	} },
	{ name: 'mention from the list', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.type('hi '); await k.symbol('@'); await snap('list open'); await k.type('lu'); await snap('filtered'); await k.tapTarget('option:Luis'); await snap('chip'); await k.type('ok'); await snap('typed on'); await k.press('delete'); await k.press('delete'); await k.press('delete'); await k.press('delete'); await snap('four deletes');
	} },
	{ name: 'mention with Enter', value: doc(p()), async run(k, snap) {
		await k.focusEnd(); await k.symbol('@'); await k.type('bru'); await k.wait(400); await k.press('enter'); await snap('chip'); await k.type('ok'); await snap('typed on');
	} },
	{ name: 'rotation and keyboard', skip: ['macos'], value: doc(p('one two three')), async run(k, snap) {
		await k.caret('two', 3); await k.type('x'); await snap('typed'); await k.rotate('LANDSCAPE'); await snap('landscape'); await k.type('y'); await snap('typed in landscape'); await k.rotate('PORTRAIT'); await snap('portrait'); await k.type('z'); await snap('typed in portrait');
		await k.hideKeyboard(); await snap('keyboard hidden'); await k.tapText('three', 5); await k.wait(1200); await k.type('w'); await snap('keyboard shown, typed');
	} },
	{ name: 'japanese', value: doc(p('x')), async run(k, snap) {
		await k.focusEnd(); await k.ime('ja'); await k.type('nihongo', 120); await snap('composition'); await k.candidate(); await snap('candidate'); await k.commit(); await snap('commit');
		await k.type('ka', 120); await k.press('delete'); await snap('composition and delete'); await k.commit(); await snap('commit 2'); await k.ime('en'); await k.type('ok'); await snap('english again');
	} },
	{ name: 'chinese', value: doc(p('x')), async run(k, snap) {
		await k.focusEnd(); await k.ime('zh'); await k.type('nihao', 120); await snap('composition'); await k.candidate(); await snap('candidate'); await k.type('zhong', 120); await k.press('delete'); await snap('composition and delete'); await k.candidate(); await snap('candidate 2');
		await k.ime('en'); await k.type('ok'); await snap('english again');
	} }
];

/** A short form of a document. */
function brief(node) {
	if (!node) return null;
	if (node.type === 'text') return node.marks?.length ? `<${node.marks.map((m) => m.type)}>${node.text}</>` : node.text;
	if (node.type === 'mention') return `[@${node.attrs.label}]`;
	if (node.type === 'hardBreak') return '\\n';
	const blocks = node.type === 'doc' || node.type.endsWith('List');
	const inner = (node.content ?? []).map(brief).join(blocks ? ' / ' : '');
	return { doc: inner, paragraph: `P(${inner})`, bulletList: `UL(${inner})`, listItem: `LI(${inner})` }[node.type] ?? `${node.type}(${inner})`;
}
const caret = (s) => (s ? `@${s.anchor}${s.head !== s.anchor ? `-${s.head}` : ''}` : '@none');

/** The editor of `main` ("old") and the editor of the pull request ("new"), two times each. */
export default {
	variants: ['old', 'new', 'old', 'new'].map((name) => ({ name, url: `/${name}/index.html` })),
	scenarios,
	async setup(d) {
		Object.assign(d, {
			async point(text, offset) {
				for (const t of text.split('|')) { const at = await d.host.command('point', { text: t, offset }); if (at) return at; }
				throw new Error(`no text ${text}`);
			},
			// The DOM selection goes to an exact place: a tap goes to the end of a word on iOS.
			async caret(text, offset) {
				if (!d.host.state.page.focused) await d.focusEnd();
				for (const t of text.split('|')) if (await d.host.command('caret', { text: t, offset })) return void (await d.wait(300));
				throw new Error(`no text ${text}`);
			},
			async tapText(text, offset) { await d.tap(await d.point(text, offset)); await d.wait(300); await d.keyboardShown?.(); },
			// A tap in the empty area of the editor puts the caret at the end.
			async focusEnd() {
				const [x, y, w, h] = await d.rect('[data-composer-content]');
				await d.tap([x + w - 30, y + h - 14]);
				await d.host.until((s) => s.page.focused, 8000, 'focus');
				await d.keyboardShown?.();
				await d.wait(300);
			},
			async tapTarget(name) {
				if (!name.startsWith('option:')) return void (await d.tap(`[data-target="${name}"]`));
				await d.host.until((s) => s.page.options[name.slice(7)], 5000, name);
				const [x, y, w, h] = d.host.state.page.options[name.slice(7)];
				await d.tap([x + w / 2, y + h / 2]);
			}
		});
	},
	async open(d, scenario) {
		await d.host.command('mount', { name: scenario.name, value: scenario.value, submitOn: scenario.submitOn, hasSendButton: scenario.hasSendButton });
		await d.wait(400);
	},
	/** Each run starts with a keyboard that learned nothing. */
	start: (d) => d.resetKeyboard?.(),
	close: (d) => d.reset(),
	brief: ({ page: s }) => `${brief(s.doc)} ${caret(s.selection)}${s.focused ? '' : ' blurred'}${s.sent.length ? ` sent ${JSON.stringify(s.sent)}` : ''}`,
	same: ({ page: s }) => [s.doc, s.selection, s.text, s.html, s.focused, s.sent]
};
