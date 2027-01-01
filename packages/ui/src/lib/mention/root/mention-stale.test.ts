import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from './mention-test.svelte';

// A source on a server: the rows of the query before stay while the answer is on its way.

const field = () => document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
const rows = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const options = () => rows().map((row) => row.textContent?.trim() ?? '');
const popupOpen = () => !!document.querySelector('[data-mention-popup][data-state="open"]');

function activeText(): string | null {
	const id = field().getAttribute('aria-activedescendant');
	return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null;
}

/** A key press in the field. Tells whether the component took it from the field and the form. */
function press(key: string, init: KeyboardEventInit = {}) {
	const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
	field().dispatchEvent(event);
	return event.defaultPrevented;
}

async function setup(kind: 'input' | 'textarea' = 'textarea') {
	let request: { resolve: (items: object[]) => void; reject: (error: unknown) => void };
	let asked = '';
	const items = (query: string) =>
		new Promise<object[]>((resolve, reject) => {
			asked = query;
			request = { resolve, reject };
		});
	await render(MentionTest, { field: kind, triggers: [{ char: '@', items, debounce: 0 }] });
	await userEvent.click(field());
	/** Waits for the request of the query, and answers it with a row for each label. */
	const answer = async (query: string, labels: string[]) => {
		await expect.poll(() => asked).toBe(query);
		request.resolve(labels.map((label) => ({ id: label, label })));
		await expect.poll(options).toEqual(labels);
	};
	/** The rows of `a` on screen, the second one active, and the answer for `al` not in yet. */
	const stale = async () => {
		await userEvent.keyboard('@a');
		await answer('a', ['Ana', 'Alba']);
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(activeText).toBe('Alba');
		await userEvent.keyboard('l');
		await expect.poll(() => asked).toBe('al');
	};
	return { answer, stale, fail: () => request.reject(new Error('offline')) };
}

describe.each(['textarea', 'input'] as const)('Mention while the next rows load, %s', (kind) => {
	it('keeps the old rows on screen, and no key picks one', async () => {
		const { answer, stale } = await setup(kind);
		await stale();
		expect(options()).toEqual(['Ana', 'Alba']);
		await expect.poll(activeText).toBeNull();

		expect(press('Enter')).toBe(true);
		expect(press('ArrowDown')).toBe(true);
		expect(press('ArrowUp')).toBe(true);
		await userEvent.hover(rows()[0]);
		expect(activeText()).toBeNull();
		expect(field().value).toBe('@al');
		// A Tab now would leave the field with `@al` as text. Shift+Tab goes back as always.
		expect(press('Tab')).toBe(true);
		expect(press('Tab', { shiftKey: true })).toBe(false);
		expect(field().value).toBe('@al');

		// The first new row is active, not the one that had the name of the old active row.
		await answer('al', ['Alma', 'Alba']);
		await expect.poll(activeText).toBe('Alma');
		await userEvent.keyboard('{Enter}');
		expect(field().value).toBe('@Alma ');
	});

	it('picks an old row with a click', async () => {
		const { stale } = await setup(kind);
		await stale();
		await userEvent.click(rows()[0]);
		await expect.poll(() => field().value).toBe('@Ana ');
	});

	it('does nothing with the repeat of an Enter that was pressed during the load', async () => {
		const { answer, stale } = await setup(kind);
		await stale();
		press('Enter');
		await answer('al', ['Alba']);
		expect(press('Enter', { repeat: true })).toBe(true);
		expect(field().value).toBe('@al');
		expect(popupOpen()).toBe(true);
		press('Enter');
		await expect.poll(() => field().value).toBe('@Alba ');
	});

	it('keeps the focus on Tab during the load, and gives Tab back after Escape', async () => {
		const { stale } = await setup(kind);
		await stale();
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(field());
		await userEvent.keyboard('{Escape}');
		await expect.poll(popupOpen).toBe(false);
		expect(press('Tab')).toBe(false);
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).not.toBe(field());
		expect(field().value).toBe('@al');
	});

	it('does nothing with the repeat of a Tab that was pressed during the load', async () => {
		const { answer, stale } = await setup(kind);
		await stale();
		press('Tab');
		await answer('al', ['Alba']);
		expect(press('Tab', { repeat: true })).toBe(true);
		expect(field().value).toBe('@al');
		press('Tab');
		await expect.poll(() => field().value).toBe('@Alba ');
	});

	it('gives Enter back after Escape, when no answer comes', async () => {
		const { stale } = await setup(kind);
		await stale();
		expect(press('Enter')).toBe(true);
		expect(press('Escape')).toBe(true);
		await expect.poll(popupOpen).toBe(false);
		expect(press('Enter')).toBe(false);
	});

	it('gives Enter back after a failure', async () => {
		const { stale, fail } = await setup(kind);
		await stale();
		fail();
		await expect
			.poll(() => document.querySelector('[data-mention-popup]')?.hasAttribute('data-error'))
			.toBe(true);
		expect(press('Enter')).toBe(false);
		expect(field().value).toBe('@al');
	});

	// An input has no new line: the browser submits its form, as for Enter.
	it('gives Shift+Enter to a textarea only', async () => {
		const { stale } = await setup(kind);
		await stale();
		expect(press('Enter', { shiftKey: true })).toBe(kind === 'input');
		expect(field().value).toBe('@al');
	});
});

// A function that answers at once never loads: the active option stays, as with an array.
it.each([true, false])(
	'keeps the active option of an immediate answer, %s',
	async (autoHighlight) => {
		const items = () => [
			{ id: '1', label: 'Alba' },
			{ id: '2', label: 'Alma' }
		];
		await render(MentionTest, { autoHighlight, triggers: [{ char: '@', items, debounce: 0 }] });
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await userEvent.keyboard(autoHighlight ? '{ArrowDown}' : '{ArrowDown}{ArrowDown}');
		await expect.poll(activeText).toBe('Alma');
		await userEvent.keyboard('a');
		await expect.poll(() => field().value).toBe('@a');
		expect(activeText()).toBe('Alma');
	}
);
