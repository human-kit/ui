import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import AutocompleteServerResultsTest from './autocomplete-server-results-test.svelte';
import { VersionedMap } from '../../primitives/versioned-collections.svelte.js';

type Answer = (names: string[] | null) => void;

let shield: HTMLElement;

// The real mouse stays where an earlier file left it, and a row under it takes the highlight.
beforeEach(async () => {
	shield = document.createElement('div');
	shield.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 20px; height: 20px';
	document.body.append(shield);
	await userEvent.hover(shield);
});

afterEach(() => shield.remove());

const frames = async () => {
	for (let i = 0; i < 4; i += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
};

async function setup(props: Record<string, unknown> = {}) {
	const requests: { query: string; answer: Answer }[] = [];
	const onSelect = vi.fn();
	const onSubmit = vi.fn();
	const screen = await render(AutocompleteServerResultsTest, {
		onRequest: (query: string, answer: Answer) => requests.push({ query, answer }),
		onSelect,
		onSubmit,
		...props
	});
	const input = screen.getByRole('searchbox').element() as HTMLInputElement;
	input.focus();
	await frames();
	const answer = async (names: string[] | null) => {
		requests.at(-1)!.answer(names);
		await frames();
	};
	const type = async (text: string) => {
		await userEvent.keyboard(text);
		await frames();
	};
	return { screen, input, requests, onSelect, onSubmit, answer, type };
}

/** The text of the option that `aria-activedescendant` points at, which must be in the DOM. */
function active(input: HTMLInputElement) {
	const id = input.getAttribute('aria-activedescendant');
	if (!id) return null;
	return document.getElementById(id)?.textContent?.trim() ?? `missing: ${id}`;
}

const option = (name: string) =>
	Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
		(o) => o.textContent?.trim() === name
	)!;
const root = () => document.querySelector('form > div')!;

describe('Autocomplete with results from a server', () => {
	it('selects no row of the older query with Enter, and submits no form', async () => {
		const { input, onSelect, onSubmit, type, answer } = await setup();
		expect(active(input)).toBe('London');

		await type('lon');
		expect(root().getAttribute('aria-busy')).toBe('true');
		expect(root().hasAttribute('data-pending')).toBe(true);
		expect(active(input)).toBeNull();
		expect(document.querySelector('[role="option"][data-focused]')).toBeNull();

		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();
		expect(onSubmit).not.toHaveBeenCalled();

		await answer(['Londrina', 'London']);
		expect(root().hasAttribute('aria-busy')).toBe(false);
		expect(active(input)).toBe('Londrina');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['londrina']);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('selects no new row with an Enter that is held while the answer comes', async () => {
		const { input, onSelect, onSubmit, type, answer } = await setup();
		await type('lon');

		await type('{Enter>}');
		await answer(['London']);
		expect(active(input)).toBe('London');
		const repeat = new KeyboardEvent('keydown', {
			key: 'Enter',
			repeat: true,
			bubbles: true,
			cancelable: true
		});
		expect(input.dispatchEvent(repeat)).toBe(false);
		await frames();
		expect(onSelect).not.toHaveBeenCalled();
		expect(onSubmit).not.toHaveBeenCalled();

		await type('{/Enter}{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['london']);
	});

	it.each([true, false])(
		'moves to no old row with the keys (autoHighlight %s)',
		async (autoHighlight) => {
			const { input, onSelect, type } = await setup({ autoHighlight });
			await type('l');

			for (const key of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp']) {
				await type(`{${key}}`);
				expect(active(input), key).toBeNull();
			}
			await type('{Enter}');
			expect(onSelect).not.toHaveBeenCalled();
		}
	);

	it('highlights the first row after an answer with the same rows', async () => {
		const { input, onSelect, type, answer } = await setup();
		await type('{ArrowDown}');
		expect(active(input)).toBe('Lisbon');
		await type('l');
		await answer(['London', 'Lisbon', 'Lima']);

		expect(active(input)).toBe('London');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['london']);
	});

	it('selects the old row that the user clicks, and keeps no pointer for the answer', async () => {
		const { input, onSelect, type, answer } = await setup();
		await type('lon');

		await userEvent.hover(option('Lima'));
		await frames();
		expect(active(input)).toBeNull();
		await userEvent.click(option('Lima'));
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['lima']);
		await userEvent.hover(shield);
		await answer(['London', 'Lima']);
		expect(active(input)).toBe('London');
	});

	it('works the same when pending comes from an effect', async () => {
		const { input, onSelect, type, answer } = await setup({ mark: 'effect' });
		await type('lon');
		expect(active(input)).toBeNull();
		await type('{ArrowDown}{Enter}');
		expect(onSelect).not.toHaveBeenCalled();

		await answer(['Londrina']);
		expect(active(input)).toBe('Londrina');
	});

	it('selects no old row after Escape removes the text', async () => {
		const { input, onSelect, type, answer } = await setup();
		await type('lon');
		await answer(['London', 'Londrina']);
		await type('{Escape}');
		expect(active(input)).toBeNull();
		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();
	});

	it('selects no old row in a virtualized list', async () => {
		const { input, onSelect, type, answer } = await setup({ virtualized: true });
		await type('lon');
		for (const key of ['ArrowDown', 'PageDown', 'Enter']) {
			await type(`{${key}}`);
			expect(active(input), key).toBeNull();
		}
		expect(onSelect).not.toHaveBeenCalled();

		await answer(['Londrina']);
		expect(active(input)).toBe('Londrina');
	});

	describe('rows that are not old', () => {
		it('keeps the highlight while the same query loads its next page', async () => {
			const { input, screen, onSelect, type, answer } = await setup();
			await type('l');
			await answer(['London', 'Lisbon']);
			await type('{ArrowDown}');

			screen.component.setPending(true);
			await frames();
			expect(active(input)).toBe('Lisbon');
			await type('{Enter}');
			expect(onSelect).toHaveBeenCalledExactlyOnceWith(['lisbon']);
		});

		it('selects at once without pending', async () => {
			const { input, onSelect, type } = await setup({ mark: 'never' });
			await type('lon');
			expect(active(input)).toBe('London');
			await type('{Enter}');
			expect(onSelect).toHaveBeenCalledExactlyOnceWith(['london']);
		});

		it('selects at once with a local filter and pending', async () => {
			const { input, onSelect, type } = await setup({ local: true });
			await type('li');
			expect(active(input)).toBe('Lisbon');
			await type('{Enter}');
			expect(onSelect).toHaveBeenCalledExactlyOnceWith(['lisbon']);
		});

		it('leaves Enter to the form during the first load', async () => {
			const { screen, onSubmit, type } = await setup({ autoHighlight: false });
			screen.component.setPending(true);
			await type('{Enter}');
			expect(onSubmit).toHaveBeenCalledOnce();
		});
	});

	it('keeps the rows that were there, also among the rows of a cache', async () => {
		const { input, onSelect, type, answer } = await setup({
			cache: { lo: ['London', 'Lobito'] }
		});
		await type('lo');

		expect(active(input)).toBeNull();
		await type('{ArrowDown}');
		expect(active(input)).toBe('Lobito');

		await answer(['London', 'Lobito']);
		await type('{Home}{ArrowUp}{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['london']);
	});

	it('waits for the next page that starts in the same task as the answer', async () => {
		const { input, screen, requests, onSelect, type } = await setup();
		await type('l');

		requests.at(-1)!.answer(['Lisbon', 'Lima']);
		screen.component.setPending(true);
		await frames();
		await type('{ArrowDown}{Enter}');
		expect(onSelect).not.toHaveBeenCalled();

		screen.component.setPending(false);
		await frames();
		expect(active(input)).toBe('Lisbon');
	});

	it('keeps the old rows when a conditional item leaves', async () => {
		const { input, onSelect, type } = await setup({ hint: true });
		await type('lon');
		expect(option('Type more')).toBeUndefined();

		await type('{ArrowDown}{Enter}');
		expect(active(input)).toBeNull();
		expect(onSelect).not.toHaveBeenCalled();
	});

	it('gives no highlight to a row that the answer disabled, when the pointer comes back', async () => {
		const { input, screen, onSelect, type, answer } = await setup();
		await type('l');

		await userEvent.hover(option('Lisbon'), { position: { x: 5, y: 5 } });
		await userEvent.hover(shield);
		screen.component.disable(['lisbon']);
		await answer(['London', 'Lisbon', 'Lima']);

		await userEvent.hover(option('Lisbon'), { position: { x: 5, y: 5 } });
		await userEvent.hover(option('Lisbon'), { position: { x: 30, y: 12 } });
		await frames();

		expect(active(input)).toBe('London');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['london']);
	});

	it.each([true, 'textValue'])(
		'takes with Enter the "Create" item that aria-activedescendant names (%s)',
		async (create) => {
			const { input, onSelect, type } = await setup({ create, start: [], autoHighlight: false });
			await type('z');
			await type('{ArrowDown}');
			expect(active(input)).toBe('Create z');
			await type('z');

			expect(active(input)).toBe('Create zz');
			await type('{Enter}');
			expect(onSelect).toHaveBeenCalledExactlyOnceWith(['create']);
		}
	);

	it('sets the text one time when a part of the consumer does it from an effect', async () => {
		const onText = vi.fn();
		const { input, screen } = await setup({ mark: 'never', onText });

		screen.component.typeFromEffect('li');
		await frames();

		expect(input.value).toBe('li');
		expect(onText).toHaveBeenCalledExactlyOnceWith('li');
	});

	it('highlights the old row that the pointer moves on after the answer', async () => {
		const { input, onSelect, type, answer } = await setup();
		await type('lon');

		await userEvent.hover(option('Lima'), { position: { x: 5, y: 5 } });
		// The same rows in the same places: the pointer is still on that one.
		await answer(['London', 'Lisbon', 'Lima']);
		expect(active(input)).toBe('London');

		await userEvent.hover(option('Lima'), { position: { x: 30, y: 12 } });
		await frames();
		expect(active(input)).toBe('Lima');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['lima']);
	});

	it('highlights no new "Create" item while rows of the older query are there', async () => {
		const { input, onSelect, type, answer } = await setup({ create: true });
		await type('l');

		expect(active(input)).toBeNull();
		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();
		await type('{ArrowDown}');
		expect(active(input)).toBe('Create l');

		await answer(['London']);
		await type('o');
		expect(active(input)).toBeNull();
	});

	it('takes no held Enter to the form when it is read-only', async () => {
		const { input, onSubmit } = await setup({ readonly: true });

		const repeat = new KeyboardEvent('keydown', {
			key: 'Enter',
			repeat: true,
			bubbles: true,
			cancelable: true
		});
		expect(input.dispatchEvent(repeat)).toBe(false);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('reads no text of the rows for a key while pending is off', async () => {
		const { type } = await setup({ mark: 'never' });
		const get = vi.spyOn(VersionedMap.prototype, 'get');
		await type('l');
		const reads = get.mock.calls.length;
		get.mockRestore();

		expect(reads).toBe(0);
	});
});
