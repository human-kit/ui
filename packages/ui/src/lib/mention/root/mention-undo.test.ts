import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent, cdp } from 'vitest/browser';
import { flushSync } from 'svelte';
import MentionUndoTest from './mention-undo-test.svelte';

const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
const LUCIA = '@[Lucía Fernández](u1)';
const HELLO = `hola ${LUCIA} chau`;
const TYPE = 'application/x-human-kit-mention';
const FIREFOX = navigator.userAgent.includes('Firefox');
const WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
// The WebKit of Playwright on Windows empties the clipboard when a page writes to a `copy` event.
const NO_CLIPBOARD = WEBKIT && /Win/.test(navigator.platform);

// The clipboard of a headless Firefox, and of WebKit on Linux, keeps `text/plain` and drops our
// type: give it back. WebKit on macOS keeps it, on the pasteboard that Safari uses.
const DROPS_TYPE = FIREFOX || (WEBKIT && /Linux/.test(navigator.platform));
let carried = '';
const keep = (event: Event) => {
	carried = (event as ClipboardEvent).clipboardData?.getData(TYPE) ?? '';
};
const giveBack = (event: Event) => {
	// A synthetic event of a test has its own data already.
	if (!event.isTrusted) return;
	const native = (event as ClipboardEvent).clipboardData!;
	const data = new DataTransfer();
	data.setData('text/plain', native.getData('text/plain'));
	if (carried && JSON.parse(carried).text === data.getData('text/plain')) {
		data.setData(TYPE, carried);
	}
	Object.defineProperty(event, 'clipboardData', { value: data });
};

beforeAll(() => {
	if (!DROPS_TYPE) return;
	// `keep` runs after the handlers of the field, `giveBack` before them.
	for (const type of ['copy', 'cut']) window.addEventListener(type, keep);
	window.addEventListener('paste', giveBack, true);
});

afterAll(() => {
	for (const type of ['copy', 'cut']) window.removeEventListener(type, keep);
	window.removeEventListener('paste', giveBack, true);
});

/** A `copy`, `cut` or `paste` event with its own data, without the system clipboard. */
function clipboardEvent(target: Element, type: string, data = new DataTransfer()) {
	const event = new ClipboardEvent(type, { bubbles: true, cancelable: true });
	// Firefox ignores the `clipboardData` of the constructor.
	Object.defineProperty(event, 'clipboardData', { value: data });
	target.dispatchEvent(event);
	return { data, event };
}

/** What a browser does for a paste that no handler prevented. */
function insertPasted(target: HTMLTextAreaElement, data: DataTransfer) {
	if (!clipboardEvent(target, 'paste', data).event.defaultPrevented) {
		target.setRangeText(
			data.getData('text/plain'),
			target.selectionStart,
			target.selectionEnd,
			'end'
		);
		target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
	}
}

function field(name: 'First' | 'Second' | 'Plain') {
	return document.querySelector(`[aria-label="${name}"]`) as HTMLTextAreaElement;
}

function valueOf(name: 'first' | 'second') {
	return document.querySelector(`[data-testid="${name}"]`)?.textContent ?? '';
}

const press = (key: string) => userEvent.keyboard(`{${MOD}>}${key}{/${MOD}}`);
const selectAll = () => press('a');
const copy = () => press('c');
const cut = () => press('x');
const paste = () => press('v');
const undo = () => press('z');
const redo = () => press('{Shift>}z{/Shift}');

/** Undoes until the value is `value`: the browsers do not group the steps in the same way. */
async function undoUntil(value: string) {
	for (let step = 0; step < 40 && valueOf('first') !== value; step++) await undo();
	expect(valueOf('first')).toBe(value);
}

async function redoUntil(value: string) {
	for (let step = 0; step < 40 && valueOf('first') !== value; step++) await redo();
	expect(valueOf('first')).toBe(value);
}

/** Types `@`, waits for the list, and picks the option at `index`. */
async function pick(index = 0) {
	await userEvent.keyboard('@');
	await expect.poll(() => document.querySelectorAll('[role="option"]').length).toBeGreaterThan(0);
	await userEvent.keyboard(`${'{ArrowDown}'.repeat(index)}{Enter}`);
}

/** `hola @Lucía Fernández chau`, typed by the user. */
async function typeHello(name: 'First' | 'Second' = 'First') {
	await userEvent.click(field(name));
	await userEvent.keyboard('hola ');
	await pick();
	await userEvent.keyboard('chau');
}

describe.each(['textarea', 'input'] as const)('Mention undo and clipboard, %s', (kind) => {
	it.each([
		['a delete of all the text', () => userEvent.keyboard('{Backspace}')],
		['a letter over all the text', () => userEvent.keyboard('x')]
	])('brings the mention back with an undo of %s, and takes it with a redo', async (_, edit) => {
		await render(MentionUndoTest, { field: kind });
		await typeHello();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
		await selectAll();
		await edit();
		const edited = valueOf('first');

		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
		await redo();
		await expect.poll(() => valueOf('first')).toBe(edited);
		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
	});

	it('brings the mention back with a redo of the pick', async () => {
		await render(MentionUndoTest, { field: kind });
		await typeHello();
		await undoUntil('');
		await redoUntil(HELLO);
	});

	it.skipIf(NO_CLIPBOARD)(
		'keeps the mention through a cut and a paste, and through their undo',
		async () => {
			await render(MentionUndoTest, { field: kind });
			await typeHello();
			await selectAll();
			await cut();
			await expect.poll(() => valueOf('first')).toBe('');
			await paste();
			await expect.poll(() => valueOf('first')).toBe(HELLO);
			// The paste goes, then the cut.
			await undo();
			await expect.poll(() => valueOf('first')).toBe('');
			await undo();
			await expect.poll(() => valueOf('first')).toBe(HELLO);
		}
	);

	it('makes a cut of a mention its own undo step', async () => {
		await render(MentionUndoTest, { field: kind });
		await typeHello();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
		field('First').setSelectionRange(5, 21);
		clipboardEvent(field('First'), 'cut');
		await expect.poll(() => valueOf('first')).toBe('hola  chau');
		await userEvent.keyboard('qq');
		await undo();
		await expect.poll(() => valueOf('first')).toBe('hola  chau');
		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
	});

	it.skipIf(NO_CLIPBOARD)(
		'keeps the mention in a copy to another field, at the place of the paste',
		async () => {
			await render(MentionUndoTest, { field: kind });
			await typeHello();
			await selectAll();
			await copy();
			await userEvent.click(field('Second'));
			await userEvent.keyboard('ojo: ');
			await paste();
			await expect.poll(() => valueOf('second')).toBe(`ojo: ${HELLO}`);
			await paste();
			await expect.poll(() => valueOf('second')).toBe(`ojo: ${HELLO}${HELLO}`);
		}
	);

	it.skipIf(NO_CLIPBOARD)('gives plain text to other fields', async () => {
		await render(MentionUndoTest, { field: kind });
		await typeHello();
		await selectAll();
		await copy();
		await userEvent.click(field('Plain'));
		await paste();
		expect(field('Plain').value).toBe('hola @Lucía Fernández chau');
	});

	it.skipIf(NO_CLIPBOARD)(
		'does not give a mention to the same text from another place',
		async () => {
			await render(MentionUndoTest, { field: kind });
			await typeHello();
			await selectAll();
			await copy();
			await userEvent.click(field('Plain'));
			await userEvent.keyboard('hola @Lucía Fernández chau');
			await selectAll();
			await copy();
			await userEvent.click(field('Second'));
			await paste();
			await expect.poll(() => valueOf('second')).toBe('hola @Lucía Fernández chau');
		}
	);

	it.skipIf(NO_CLIPBOARD)('leaves a part of a mention as plain text in a paste', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		field('First').setSelectionRange(0, 10);
		await copy();
		await userEvent.click(field('Second'));
		await paste();
		await expect.poll(() => valueOf('second')).toBe('hola @Lucí');
	});

	it.skipIf(NO_CLIPBOARD)(
		'gives the pasted person, when the paste replaces the same name of a different person',
		async () => {
			await render(MentionUndoTest, { field: kind, initial: '@[Ana](u3)' });
			await userEvent.click(field('Second'));
			await pick(1);
			await expect.poll(() => valueOf('second')).toBe('@[Ana](u2) ');
			field('Second').setSelectionRange(0, 4);
			await copy();
			await userEvent.click(field('First'));
			await selectAll();
			await paste();
			await expect.poll(() => valueOf('first')).toBe('@[Ana](u2)');
			await undo();
			await expect.poll(() => valueOf('first')).toBe('@[Ana](u3)');
			await redo();
			await expect.poll(() => valueOf('first')).toBe('@[Ana](u2)');
		}
	);

	it('gives each of two people with the same name in the order of the undo steps', async () => {
		await render(MentionUndoTest, { field: kind });
		await userEvent.click(field('First'));
		await pick(1);
		await expect.poll(() => valueOf('first')).toBe('@[Ana](u2) ');
		await selectAll();
		await userEvent.keyboard('{Backspace}');
		await pick(2);
		await expect.poll(() => valueOf('first')).toBe('@[Ana](u3) ');
		await undoUntil('@[Ana](u2) ');
		await redoUntil('@[Ana](u3) ');
	});

	it('keeps a mention that the user edited as plain text, and brings it back with the undo', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		field('First').setSelectionRange(21, 21);
		await userEvent.keyboard('{Backspace}');
		await expect.poll(() => valueOf('first')).toBe('hola @Lucía Fernánde chau');
		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
	});

	it('keeps plain text that the user typed again as plain text, also after an undo', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		await selectAll();
		await userEvent.keyboard('hola @Lucía Fernández chau');
		// The list of the last `@` is closed: the text goes on after a space.
		await expect.poll(() => valueOf('first')).toBe('hola @Lucía Fernández chau');
		field('First').setSelectionRange(0, 0);
		await userEvent.keyboard('{Delete}');
		await undo();
		await expect.poll(() => valueOf('first')).toBe('hola @Lucía Fernández chau');
	});

	it('brings the mentions back after a new value from the app', async () => {
		await render(MentionUndoTest, { field: kind, next: 'otro texto' });
		await typeHello();
		await selectAll();
		await userEvent.keyboard('{Backspace}');
		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
		await document.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
		await expect.poll(() => field('First').value).toBe('otro texto');
		await userEvent.click(field('First'));
		await selectAll();
		await userEvent.keyboard('z');
		await undo();
		await expect.poll(() => valueOf('first')).toBe('otro texto');
	});

	it('gives no mention of a value that a form reset replaced to the same plain text', async () => {
		await render(MentionUndoTest, {
			field: kind,
			initial: 'hola @Lucía Fernández chau',
			next: HELLO
		});
		await document.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
		await document.querySelector<HTMLButtonElement>('button[type="reset"]')!.click();
		await expect.poll(() => valueOf('first')).toBe('hola @Lucía Fernández chau');
		await userEvent.click(field('First'));
		field('First').setSelectionRange(26, 26);
		await userEvent.keyboard('!');
		await undo();
		await expect.poll(() => valueOf('first')).toBe('hola @Lucía Fernández chau');
	});

	it.skipIf(NO_CLIPBOARD)('keeps the mention with emoji and accents before it', async () => {
		await render(MentionUndoTest, { field: kind, initial: `👩‍👩‍👧 é ${LUCIA} 🎉` });
		const value = `👩‍👩‍👧 é ${LUCIA} 🎉`;
		await userEvent.click(field('First'));
		await selectAll();
		await cut();
		await expect.poll(() => valueOf('first')).toBe('');
		await userEvent.keyboard('ya ');
		await paste();
		await expect.poll(() => valueOf('first')).toBe(`ya ${value}`);
	});

	// `hola @Lucía Fernández chau` is 26 characters, and the mention ends at 21.
	it.each([
		[24, `hola ${LUCIA} ch`],
		[10, 'hola @Lucí']
	])('keeps the whole mentions of a paste that maxlength %i cuts', async (limit, value) => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		field('First').setSelectionRange(0, 26);
		const { data } = clipboardEvent(field('First'), 'copy');
		const target = field('Second');
		target.maxLength = limit;
		await userEvent.click(target);
		// What the browser does for this paste: only the part that fits goes in.
		clipboardEvent(target, 'paste', data);
		target.setRangeText(data.getData('text/plain').slice(0, limit), 0, 0, 'end');
		target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
		await expect.poll(() => valueOf('second')).toBe(value);
	});

	it.skipIf(NO_CLIPBOARD)('keeps the mentions of a real paste that maxlength cuts', async () => {
		await render(MentionUndoTest, { field: kind, initial: `${LUCIA} @[Ana](u2) chau` });
		await userEvent.click(field('First'));
		await selectAll();
		await copy();
		field('Second').maxLength = 19;
		await userEvent.click(field('Second'));
		await paste();
		await expect.poll(() => valueOf('second')).toBe(`${LUCIA} @A`);
	});

	// WebKit drops the types that a page adds to a drag of a field: the text arrives alone.
	it.skipIf(WEBKIT).each([
		['in the field', 'First', ` chau${LUCIA}`],
		['to another field', 'Second', LUCIA]
	] as const)('keeps a mention that the user drags %s', async (_, name, value) => {
		await render(MentionUndoTest, { field: kind, initial: `${LUCIA} chau` });
		const source = field('First');
		await userEvent.click(source);
		source.setSelectionRange(0, 16);
		// From the first letters of the mention to the space after the end of the text.
		await userEvent.dragAndDrop(source, field(name), {
			sourcePosition: { x: 30, y: 10 },
			targetPosition: { x: 280, y: 10 }
		});
		const key = name === 'First' ? 'first' : 'second';
		await expect.poll(() => valueOf(key)).toBe(value);
	});

	it('writes the copied mentions next to the shown text', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		field('First').setSelectionRange(0, 26);
		const { data, event } = clipboardEvent(field('First'), 'copy');
		expect(event.defaultPrevented).toBe(true);
		expect(data.getData('text/plain')).toBe('hola @Lucía Fernández chau');
		expect(JSON.parse(data.getData(TYPE)).ranges).toMatchObject([
			{ start: 5, end: 21, token: { id: 'u1' } }
		]);
		await userEvent.click(field('Second'));
		insertPasted(field('Second'), data);
		await expect.poll(() => valueOf('second')).toBe(HELLO);
	});

	it('removes the text of a cut with mentions', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		await selectAll();
		const { data, event } = clipboardEvent(field('First'), 'cut');
		expect(event.defaultPrevented).toBe(true);
		expect(data.getData('text/plain')).toBe('hola @Lucía Fernández chau');
		await expect.poll(() => valueOf('first')).toBe('');
		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
	});

	it.skipIf(NO_CLIPBOARD)('removes the text when the app itself runs the cut', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		const button = document.body.appendChild(document.createElement('button'));
		button.textContent = 'Cut all';
		button.onclick = () => {
			field('First').focus();
			field('First').select();
			document.execCommand('cut');
		};
		await userEvent.click(button);
		button.remove();
		await expect.poll(() => valueOf('first')).toBe('');
		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
	});

	/** A button of the app that cuts the mention of the first field, and then does `then`. */
	async function cutByTheApp(then: (first: HTMLTextAreaElement) => void) {
		const button = document.body.appendChild(document.createElement('button'));
		button.textContent = 'Cut the mention';
		button.onmousedown = (event) => event.preventDefault();
		button.onclick = () => {
			field('First').focus();
			field('First').setSelectionRange(5, 21);
			document.execCommand('cut');
			then(field('First'));
		};
		await userEvent.click(button);
		button.remove();
	}

	const selection = (target: HTMLTextAreaElement) => [target.selectionStart, target.selectionEnd];

	it.skipIf(NO_CLIPBOARD).each([
		['moves the caret', (first: HTMLTextAreaElement) => first.setSelectionRange(0, 0), [0, 0]],
		['selects all the text', (first: HTMLTextAreaElement) => first.select(), [0, 10]]
	])('removes only the cut text when the app then %s', async (_, then, after) => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		await cutByTheApp(then);
		await expect.poll(() => valueOf('first')).toBe('hola  chau');
		expect(document.activeElement).toBe(field('First'));
		expect(selection(field('First'))).toEqual(after);
		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
	});

	it.skipIf(NO_CLIPBOARD)(
		'removes only the cut text when the app then goes to another field',
		async () => {
			await render(MentionUndoTest, { field: kind, initial: HELLO });
			await userEvent.click(field('First'));
			await cutByTheApp(() => {
				const other = field('Plain');
				other.value = 'keep me';
				other.focus();
				other.setSelectionRange(0, 4);
			});
			await expect.poll(() => valueOf('first')).toBe('hola  chau');
			expect(field('Plain').value).toBe('keep me');
			expect(document.activeElement).toBe(field('Plain'));
			expect(selection(field('Plain'))).toEqual([0, 4]);
		}
	);

	it.skipIf(NO_CLIPBOARD)('removes the cut text when the app then leaves the field', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		await cutByTheApp((first) => first.blur());
		await expect.poll(() => valueOf('first')).toBe('hola  chau');
		expect(document.activeElement).toBe(document.body);
	});

	it.skipIf(NO_CLIPBOARD)('keeps the other mention of two that are equal', async () => {
		await render(MentionUndoTest, { field: kind, initial: '@[Ana](u2) @[Ana](u3)' });
		await userEvent.click(field('First'));
		const button = document.body.appendChild(document.createElement('button'));
		button.textContent = 'Cut the first';
		button.onclick = () => {
			field('First').focus();
			field('First').setSelectionRange(0, 5);
			document.execCommand('cut');
			field('First').setSelectionRange(9, 9);
			field('First').blur();
		};
		await userEvent.click(button);
		button.remove();
		await expect.poll(() => valueOf('first')).toBe('@[Ana](u3)');
	});

	it.skipIf(NO_CLIPBOARD)('keeps a new text that the app writes after its cut', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		await cutByTheApp((first) => (first.value = 'something else, and longer than before'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(field('First').value).toBe('something else, and longer than before');
	});

	// The browser cuts this one itself, thus the field hears the `input` inside the command, and
	// the write of the app that comes after it has no event.
	it('keeps a new text that the app writes after a cut with no mention', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		const button = document.body.appendChild(document.createElement('button'));
		button.textContent = 'Cut the last word';
		button.onclick = () => {
			field('First').focus();
			field('First').setSelectionRange(22, 26);
			document.execCommand('cut');
			field('First').value = 'something else, and longer than before';
		};
		await userEvent.click(button);
		button.remove();
		await expect.poll(() => valueOf('first')).toBe(`hola ${LUCIA} `);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(field('First').value).toBe('something else, and longer than before');
	});

	it('leaves a copy without a whole mention to the browser', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		field('First').setSelectionRange(0, 10);
		const { data, event } = clipboardEvent(field('First'), 'copy');
		expect(event.defaultPrevented).toBe(false);
		expect([...data.types]).toEqual([]);
	});

	it.each([
		['an unknown trigger', { trigger: '$', id: 'u1', label: 'Lucía Fernández' }],
		['a label that is not the pasted text', { trigger: '@', id: 'u1', label: 'Otra' }],
		['no token', null]
	])('pastes plain text for a clipboard with %s', async (_, token) => {
		await render(MentionUndoTest, { field: kind });
		await userEvent.click(field('First'));
		const data = new DataTransfer();
		data.setData('text/plain', '@Lucía Fernández');
		data.setData(
			TYPE,
			JSON.stringify({ text: '@Lucía Fernández', ranges: [{ start: 0, end: 16, token }] })
		);
		insertPasted(field('First'), data);
		await expect.poll(() => valueOf('first')).toBe('@Lucía Fernández');
	});

	// Any page can write our type. Such ranges would give a broken value, thus all is plain text.
	const ana = (start: number) => ({
		start,
		end: start + 4,
		token: { trigger: '@', id: 'u2', label: 'Ana' }
	});
	it.each([
		['one range two times', '@Ana', [ana(0), ana(0)]],
		['ranges out of order', '@Ana @Ana', [ana(5), ana(0)]],
		['a range that starts before the text', '@Ana', [{ ...ana(0), start: -4 }]],
		['a range that ends after the text', '@Ana', [{ ...ana(0), end: 9 }]],
		['a token with no id', '@Ana', [{ ...ana(0), token: { trigger: '@', label: 'Ana' } }]]
	])('pastes plain text for a clipboard with %s', async (_, text, ranges) => {
		await render(MentionUndoTest, { field: kind, initial: 'x ' });
		await userEvent.click(field('First'));
		field('First').setSelectionRange(2, 2);
		const data = new DataTransfer();
		data.setData('text/plain', text);
		data.setData(TYPE, JSON.stringify({ text, ranges }));
		insertPasted(field('First'), data);
		await expect.poll(() => valueOf('first')).toBe(`x ${text}`);
	});

	it('removes the text of a cut in a field of another document', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		const frame = document.body.appendChild(document.createElement('iframe'));
		const target = field('First');
		frame.contentDocument!.body.append(target);
		target.focus();
		target.select();
		clipboardEvent(target, 'cut');
		await expect.poll(() => target.value).toBe('');
		frame.remove();
	});

	it('leaves the copy to a handler of the app that prevents it', async () => {
		await render(MentionUndoTest, {
			field: kind,
			initial: HELLO,
			oncopy: (event: Event) => event.preventDefault()
		});
		field('First').setSelectionRange(0, 26);
		expect([...clipboardEvent(field('First'), 'copy').data.types]).toEqual([]);
	});

	// The browsers put several deletes in one undo step: the undo then goes back to a text
	// that lost no mention at the first of them.
	it.each([
		['two Backspace', '{Backspace}{Backspace}', 22],
		['a run of Backspace', '{Backspace>8/}', 26],
		['two Delete', '{Delete}{Delete}', 4],
		['a run of Delete', '{Delete>9/}', 0]
	])('brings the mention back after %s and an undo', async (_, keys, caret) => {
		await render(MentionUndoTest, { field: kind });
		await typeHello();
		field('First').setSelectionRange(caret, caret);
		await userEvent.keyboard(keys);
		await undoUntil(HELLO);
	});

	it.each([
		['right after the pick', false],
		['after the caret moved', true]
	])('brings the mention of a pick back after two Backspace, %s', async (_, moved) => {
		await render(MentionUndoTest, { field: kind });
		await userEvent.click(field('First'));
		await pick();
		if (moved) {
			field('First').setSelectionRange(0, 0);
			field('First').setSelectionRange(17, 17);
		}
		await userEvent.keyboard('{Backspace}{Backspace}');
		await undo();
		// WebKit can put the pick in the same step: the text of the mention then stays away.
		const text = field('First').value;
		if (moved) expect(text).toBe('@Lucía Fernández ');
		await expect.poll(() => valueOf('first')).toBe(text.replace('@Lucía Fernández', LUCIA));
	});

	// WebKit can redo after a new edit.
	it.each([
		['one mention', 'ab '],
		['the second of two mentions', `${LUCIA} `]
	])('gives %s with a redo after an edit that followed an undo', async (_, initial) => {
		await render(MentionUndoTest, { field: kind, initial });
		await userEvent.click(field('First'));
		field('First').setSelectionRange(99, 99);
		await pick();
		await undo();
		await userEvent.keyboard('{Backspace}');
		await redo();
		const text = field('First').value;
		await expect.poll(() => valueOf('first')).toBe(text.replaceAll('@Lucía Fernández', LUCIA));
	});

	it('brings the mention of a value of the app back after two Backspace', async () => {
		await render(MentionUndoTest, { field: kind, initial: `${LUCIA} ` });
		await userEvent.click(field('First'));
		field('First').setSelectionRange(17, 17);
		await userEvent.keyboard('{Backspace}{Backspace}');
		await undo();
		await expect.poll(() => valueOf('first')).toBe(`${LUCIA} `);
	});

	it('brings both mentions back after a run of Backspace through them', async () => {
		const both = `${LUCIA} @[Ana](u2) `;
		await render(MentionUndoTest, { field: kind, initial: both });
		await userEvent.click(field('First'));
		field('First').setSelectionRange(22, 22);
		await userEvent.keyboard('{Backspace>12/}');
		await undoUntil(both);
	});

	it('brings the mention back after a long text typed over it', async () => {
		await render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		await selectAll();
		await userEvent.keyboard('abcdefghij'.repeat(15));
		await undoUntil(HELLO);
	});
});

/** A pseudo-random sequence of numbers in [0, 1) that a seed gives again (mulberry32). */
function randomFrom(seed: number) {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let next = Math.imul(state ^ (state >>> 15), 1 | state);
		next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next;
		return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
	};
}

const PEOPLE = /@\[[^\]]*\]\([^)]*\)/g;
const APP_VALUES = [
	'',
	`${LUCIA} `,
	'ab @[Ana](u2) cd',
	'ab @Ana cd',
	`@[Ana](u3)@[Ana](u2) ${LUCIA}`
];
const SEEDS = 2;
const STEPS = 50;
const CHROMIUM = /Chrome/.test(navigator.userAgent);

/**
 * Random edits, undos and redos. The browser groups them as it likes. After each undo and
 * redo, the value must be one that the field had before with that same text.
 */
async function fuzz(kind: 'textarea' | 'input', seed: number, steps: number) {
	const random = randomFrom(seed);
	const below = (count: number) => Math.floor(random() * count);
	const screen = await render(MentionUndoTest, {
		field: kind,
		initial: `ab ${LUCIA} cd @[Ana](u2) `
	});
	const component = screen.component as unknown as {
		get: () => string;
		set: (value: string) => void;
	};
	const target = field('First');
	const seen = new Map<string, Set<string>>();
	const log: string[] = [];
	const stats = { undos: 0, restored: 0, unseen: 0 };
	let previous = component.get();
	let failure = '';

	const remember = () => {
		const values = seen.get(target.value) ?? new Set<string>();
		seen.set(target.value, values.add(component.get()));
	};
	// The window hears an `input` after the handler of the field.
	const check = (event: Event) => {
		if (event.target !== target) return;
		const value = component.get();
		if ((event as InputEvent).inputType?.startsWith('history')) {
			stats.undos++;
			const known = seen.get(target.value);
			if (known && value.match(PEOPLE)) stats.restored++;
			if (known && !known.has(value)) {
				failure ||= `${JSON.stringify(value)} is not one of ${JSON.stringify([...known])}`;
			}
			if (!known) {
				// A text of the browser that the field never had: no mention may come from nowhere.
				stats.unseen++;
				const had: string[] = previous.match(PEOPLE) ?? [];
				for (const mention of value.match(PEOPLE) ?? []) {
					const index = had.indexOf(mention);
					if (index < 0) failure ||= `${mention} is new in ${JSON.stringify(value)}`;
					else had.splice(index, 1);
				}
				remember();
			}
		} else {
			remember();
		}
		previous = value;
	};

	remember();
	window.addEventListener('input', check);
	await userEvent.click(target);
	const caret = () => {
		const length = target.value.length;
		const start = random() < 0.4 ? length : below(length + 1);
		const end = random() < 0.75 ? start : Math.min(length, start + 1 + below(12));
		target.focus();
		target.setSelectionRange(start, end);
		return `${start}-${end}`;
	};
	const keys = async (name: string, value: string) => {
		log.push(`${name} ${value}`);
		await userEvent.keyboard(value);
	};
	const edits: [number, () => Promise<unknown>][] = [
		[14, () => keys('type', ['a', 'b', ' ', 'ab ', ' @Ana', 'Ana', '.'][below(7)])],
		[10, () => keys('backspace', `{Backspace>${1 + below(7)}/}`)],
		[7, () => keys('delete', `{Delete>${1 + below(7)}/}`)],
		[3, () => keys('word', `{${MOD}>}{${random() < 0.5 ? 'Backspace' : 'Delete'}}{/${MOD}}`)],
		[14, async () => log.push(`caret ${caret()}`)],
		[
			7,
			async () => {
				await keys('pick', ' @');
				if (!target.hasAttribute('aria-controls')) return;
				await keys('pick', `${'{ArrowDown}'.repeat(below(3))}{Enter}`);
			}
		],
		[
			3,
			async () => {
				await selectAll();
				await keys('all', ['{Backspace}', 'a'][below(2)]);
			}
		],
		[
			3,
			async () => {
				// The clipboard of this engine takes nothing from a page.
				if (NO_CLIPBOARD) return;
				log.push('cut');
				await cut();
			}
		],
		[
			4,
			async () => {
				if (NO_CLIPBOARD) return;
				log.push('paste');
				await paste();
			}
		],
		[
			2,
			async () => {
				// Through the native edit command: `keyboard` splits the two halves of an emoji.
				log.push('emoji');
				document.execCommand('insertText', false, '👩‍👩‍👧é');
			}
		],
		[
			3,
			async () => {
				if (!CHROMIUM) return;
				log.push('compose');
				const session = cdp() as unknown as { send(method: string, params: object): Promise<void> };
				for (const text of ['n', 'ni']) {
					const at = text.length;
					const composing = { text, selectionStart: at, selectionEnd: at };
					await session.send('Input.imeSetComposition', composing);
				}
				await session.send('Input.insertText', { text: 'ñ' });
			}
		],
		[
			2,
			async () => {
				const value = APP_VALUES[below(APP_VALUES.length)];
				log.push(`app ${JSON.stringify(value)}`);
				component.set(value);
				flushSync();
				previous = component.get();
				remember();
			}
		],
		[
			22,
			async () => {
				const redoing = random() < 0.35;
				for (let count = 1 + below(5); count > 0 && !failure; count--) {
					log.push(redoing ? 'redo' : 'undo');
					await (redoing ? redo() : undo());
				}
			}
		]
	];
	const total = edits.reduce((sum, [weight]) => sum + weight, 0);
	try {
		for (let step = 0; step < steps && !failure; step++) {
			let pick = below(total);
			await edits.find(([weight]) => (pick -= weight) < 0)![1]();
		}
	} finally {
		window.removeEventListener('input', check);
		screen.unmount();
	}
	if (failure) {
		throw new Error(`seed ${seed}, ${kind}: ${failure}\n${log.slice(-25).join('\n')}`);
	}
	return stats;
}

describe.each(['textarea', 'input'] as const)('Mention undo at random, %s', (kind) => {
	it('gives only mentions that the text had', { timeout: 120_000 }, async () => {
		let restored = 0;
		for (let seed = 1; seed <= SEEDS; seed++) {
			restored += (await fuzz(kind, seed, STEPS)).restored;
		}
		// The run did bring mentions back.
		expect(restored).toBeGreaterThan(5);
	});
});
