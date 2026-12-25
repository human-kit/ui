import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionUndoTest from './mention-undo-test.svelte';

const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
const LUCIA = '@[Lucía Fernández](u1)';
const HELLO = `hola ${LUCIA} chau`;
const TYPE = 'application/x-human-kit-mention';
const FIREFOX = navigator.userAgent.includes('Firefox');
// The WebKit of Playwright on Windows empties the clipboard when a page writes to a `copy` event.
const NO_CLIPBOARD =
	/AppleWebKit/.test(navigator.userAgent) &&
	!/Chrome/.test(navigator.userAgent) &&
	/Win/.test(navigator.platform);

// The clipboard of a headless Firefox keeps `text/plain` and drops our type: give it back.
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
	if (!FIREFOX) return;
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
		render(MentionUndoTest, { field: kind });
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
		render(MentionUndoTest, { field: kind });
		await typeHello();
		await undoUntil('');
		await redoUntil(HELLO);
	});

	it.skipIf(NO_CLIPBOARD)(
		'keeps the mention through a cut and a paste, and through their undo',
		async () => {
			render(MentionUndoTest, { field: kind });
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

	it.skipIf(NO_CLIPBOARD)(
		'keeps the mention in a copy to another field, at the place of the paste',
		async () => {
			render(MentionUndoTest, { field: kind });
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
		render(MentionUndoTest, { field: kind });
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
			render(MentionUndoTest, { field: kind });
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
		render(MentionUndoTest, { field: kind, initial: HELLO });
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
			render(MentionUndoTest, { field: kind, initial: '@[Ana](u3)' });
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
		render(MentionUndoTest, { field: kind });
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
		render(MentionUndoTest, { field: kind, initial: HELLO });
		await userEvent.click(field('First'));
		field('First').setSelectionRange(21, 21);
		await userEvent.keyboard('{Backspace}');
		await expect.poll(() => valueOf('first')).toBe('hola @Lucía Fernánde chau');
		await undo();
		await expect.poll(() => valueOf('first')).toBe(HELLO);
	});

	it('keeps plain text that the user typed again as plain text, also after an undo', async () => {
		render(MentionUndoTest, { field: kind, initial: HELLO });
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
		render(MentionUndoTest, { field: kind, next: 'otro texto' });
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
		render(MentionUndoTest, { field: kind, initial: 'hola @Lucía Fernández chau', next: HELLO });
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
		render(MentionUndoTest, { field: kind, initial: `👩‍👩‍👧 é ${LUCIA} 🎉` });
		const value = `👩‍👩‍👧 é ${LUCIA} 🎉`;
		await userEvent.click(field('First'));
		await selectAll();
		await cut();
		await expect.poll(() => valueOf('first')).toBe('');
		await userEvent.keyboard('ya ');
		await paste();
		await expect.poll(() => valueOf('first')).toBe(`ya ${value}`);
	});

	it('writes the copied mentions next to the shown text', async () => {
		render(MentionUndoTest, { field: kind, initial: HELLO });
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
		render(MentionUndoTest, { field: kind, initial: HELLO });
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
		render(MentionUndoTest, { field: kind, initial: HELLO });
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

	it('leaves a copy without a whole mention to the browser', async () => {
		render(MentionUndoTest, { field: kind, initial: HELLO });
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
		render(MentionUndoTest, { field: kind });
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

	it('leaves the copy to a handler of the app that prevents it', async () => {
		render(MentionUndoTest, {
			field: kind,
			initial: HELLO,
			oncopy: (event: Event) => event.preventDefault()
		});
		field('First').setSelectionRange(0, 26);
		expect([...clipboardEvent(field('First'), 'copy').data.types]).toEqual([]);
	});
});
