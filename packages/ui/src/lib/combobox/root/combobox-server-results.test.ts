import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxServerResultsTest from './combobox-server-results-test.svelte';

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
	const onRun = vi.fn();
	const onSubmit = vi.fn();
	const screen = render(ComboBoxServerResultsTest, {
		onRequest: (query: string, answer: Answer) => requests.push({ query, answer }),
		onSelect,
		onRun,
		onSubmit,
		...props
	});
	const input = screen.getByRole('combobox').element() as HTMLInputElement;
	input.focus();
	/** Opens the list on the rows that it has at the start, as a user who looks at them. */
	const open = async () => {
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => options().length).toBeGreaterThan(0);
		await frames();
	};
	const answer = async (names: string[] | null) => {
		requests.at(-1)!.answer(names);
		await frames();
	};
	const type = async (text: string) => {
		await userEvent.keyboard(text);
		await frames();
	};
	return { screen, input, requests, onSelect, onRun, onSubmit, open, answer, type };
}

/** The text of the option that `aria-activedescendant` points at, which must be in the DOM. */
function active(input: HTMLInputElement) {
	const id = input.getAttribute('aria-activedescendant');
	if (!id) return null;
	return document.getElementById(id)?.textContent?.trim() ?? `missing: ${id}`;
}

const options = () =>
	Array.from(document.querySelectorAll('[role="option"]')).map((o) => o.textContent?.trim());
const option = (name: string) =>
	Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
		(o) => o.textContent?.trim() === name
	)!;
const highlighted = () =>
	Array.from(document.querySelectorAll('[role="option"][data-focused]')).map((o) =>
		o.textContent?.trim()
	);
const root = () => document.querySelector('[data-combobox]')!;

describe('ComboBox with results from a server', () => {
	it('selects no row of the older query with Enter, and submits no form', async () => {
		const { input, onSelect, onSubmit, open, type, answer } = await setup();
		await open();

		await type('lon');
		expect(options()).toEqual(['London', 'Lisbon', 'Lima']);
		expect(root().getAttribute('aria-busy')).toBe('true');
		expect(active(input)).toBeNull();
		expect(highlighted()).toEqual([]);

		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();
		expect(onSubmit).not.toHaveBeenCalled();
		expect(input.getAttribute('aria-expanded')).toBe('true');
		expect(input.value).toBe('lon');

		await answer(['Londrina', 'London']);
		expect(root().hasAttribute('aria-busy')).toBe(false);
		expect(active(input)).toBe('Londrina');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('londrina');
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('selects no row when Enter comes in the same task as the text', async () => {
		const { input, onSelect, open } = await setup();
		await open();

		input.value = 'lon';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		input.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
		);
		expect(onSelect).not.toHaveBeenCalled();
	});

	it('selects no new row with an Enter that is held while the answer comes', async () => {
		const { input, onSelect, onSubmit, open, type, answer } = await setup();
		await open();
		await type('lon');

		await type('{Enter>}');
		await answer(['London']);
		expect(active(input)).toBe('London');
		// The repeat of the key that is still down.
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
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('london');
	});

	it.each([true, false])(
		'moves to no old row with the keys (autoHighlight %s)',
		async (autoHighlight) => {
			const { input, onSelect, open, type } = await setup({ autoHighlight });
			await open();
			await type('l');

			for (const key of ['ArrowDown', 'ArrowUp', 'End', 'Home', 'PageDown', 'PageUp']) {
				await type(`{${key}}`);
				expect(active(input), key).toBeNull();
				expect(highlighted(), key).toEqual([]);
			}
			await type('{Enter}');
			expect(onSelect).not.toHaveBeenCalled();
		}
	);

	it('selects the old row that the user clicks', async () => {
		const { onSelect, open, type } = await setup();
		await open();
		await type('lon');

		await userEvent.click(option('Lisbon'));
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('lisbon');
	});

	it('does not keep the pointer of an old row for the answer', async () => {
		const { input, onSelect, open, type, answer } = await setup();
		await open();
		await type('lon');

		await userEvent.hover(option('Lima'));
		await frames();
		expect(active(input)).toBeNull();
		await userEvent.hover(shield);
		await answer(['London', 'Lima']);

		expect(active(input)).toBe('London');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('london');
	});

	it('waits for the answer of the last of two queries', async () => {
		const { input, requests, onSelect, open, type, answer } = await setup();
		await open();
		await type('lo');
		const first = requests.at(-1)!;
		await type('n');

		first.answer(['Lobito']);
		await frames();
		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();

		await answer(['London']);
		expect(active(input)).toBe('London');
	});

	it('uses the rows that come while pending stays on', async () => {
		const { input, screen, open, type, answer } = await setup();
		await open();
		await type('lon');

		await answer(['Londrina']);
		screen.component.setPending(true);
		await frames();
		expect(active(input)).toBe('Londrina');
	});

	it('selects nothing after an answer with no results', async () => {
		const { input, onSelect, open, type, answer } = await setup();
		await open();
		await type('xyz');
		await answer([]);

		expect(active(input)).toBeNull();
		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();
	});

	it('highlights the first row again after an answer with the same rows', async () => {
		const { input, onSelect, open, type, answer } = await setup();
		await open();
		await type('l');
		await answer(['London', 'Lisbon', 'Lima']);

		expect(active(input)).toBe('London');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('london');
	});

	it('gives back the rows that stay after a request that failed', async () => {
		const { input, onSelect, open, type, answer } = await setup();
		await open();
		await type('lon');
		await answer(null);

		// `pending` is off: the consumer says that these rows are the ones to use.
		expect(active(input)).toBe('London');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('london');
	});

	it('gives back the rows when the consumer says that the text is theirs again', async () => {
		const { input, onSelect, type, answer } = await setup({ start: [], mark: 'derived' });
		await type('lo');
		await answer(['London', 'Lobito']);
		await type('n');
		expect(active(input)).toBeNull();

		await type('{Backspace}');
		expect(active(input)).toBe('London');
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('london');
	});

	it('holds the rows while pending stays on, also for the text that they answer', async () => {
		const { input, onSelect, type, answer } = await setup({ start: [] });
		await type('lo');
		await answer(['London', 'Lobito']);
		await type('n{Backspace}{Enter}');

		expect(active(input)).toBeNull();
		expect(onSelect).not.toHaveBeenCalled();
	});

	it('selects no old row after ComboBox.Clear empties the text', async () => {
		const { screen, requests, onSelect, open, type, answer } = await setup();
		await open();
		await type('lon');
		await answer(['London', 'Londrina']);

		await userEvent.click(screen.getByRole('button', { name: 'Clear input' }));
		await frames();
		expect(requests.at(-1)!.query).toBe('');
		onSelect.mockClear();
		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();
	});

	it('selects no old row in the multiple mode, and keeps the highlight after a selection', async () => {
		const { input, onSelect, open, type, answer } = await setup({ selectionMode: 'multiple' });
		await open();
		await type('lon');
		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();

		await answer(['London', 'Londrina']);
		await type('{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['london']);
		// The selection removes the text, which is not a text of the user.
		expect(active(input)).toBe('London');
		expect(highlighted()).toEqual(['London']);
	});

	it('works the same when pending comes from an effect', async () => {
		const { input, onSelect, open, type, answer } = await setup({ mark: 'effect' });
		await open();
		await type('lon');
		expect(active(input)).toBeNull();
		await type('{ArrowDown}{Enter}');
		expect(onSelect).not.toHaveBeenCalled();

		await answer(['Londrina']);
		expect(active(input)).toBe('Londrina');
	});

	it('works the same when the parent holds the text', async () => {
		const { input, onSelect, open, type, answer } = await setup({ controlledInput: true });
		await open();
		await type('lon');
		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();
		expect(input.value).toBe('lon');

		await answer(['London']);
		expect(active(input)).toBe('London');
	});

	it('selects no old row in a virtualized list', async () => {
		const start = Array.from({ length: 40 }, (_, index) => `City ${index}`);
		const { input, onSelect, open, type, answer } = await setup({ virtualized: true, start });
		await open();
		await type('lon');

		for (const key of ['ArrowDown', 'End', 'PageDown', 'Enter']) {
			await type(`{${key}}`);
			expect(active(input), key).toBeNull();
		}
		expect(onSelect).not.toHaveBeenCalled();

		await answer(['London', 'Londrina']);
		expect(active(input)).toBe('London');
		await type('{End}{Enter}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('londrina');
	});

	describe('a list that opens during the load', () => {
		it('selects no old row that the typing opens', async () => {
			const { input, onSelect, type, answer } = await setup();

			await type('lon');
			expect(input.getAttribute('aria-expanded')).toBe('true');
			expect(options()).toEqual(['London', 'Lisbon', 'Lima']);
			expect(active(input)).toBeNull();
			await type('{ArrowDown}{Enter}');
			expect(onSelect).not.toHaveBeenCalled();

			await answer(['Londrina']);
			expect(active(input)).toBe('Londrina');
		});

		it('selects no old row after Escape and a new open', async () => {
			const { input, onSelect, open, type } = await setup({ autoHighlight: false });
			await open();
			await type('lon');
			await type('{Escape}');
			expect(input.getAttribute('aria-expanded')).toBe('false');

			// Enter opens a closed list, as always.
			await type('{Enter}');
			expect(input.getAttribute('aria-expanded')).toBe('true');
			await type('{ArrowDown}{Enter}');
			expect(active(input)).toBeNull();
			expect(onSelect).not.toHaveBeenCalled();
		});
	});

	describe('actions', () => {
		it('runs no old result that is an action', async () => {
			const { onRun, open, type, answer } = await setup({ asActions: true });
			await open();
			await type('lon');
			await type('{ArrowDown}{Enter}');
			expect(onRun).not.toHaveBeenCalled();

			await answer(['London']);
			await type('{Enter}');
			expect(onRun).toHaveBeenCalledExactlyOnceWith('london');
		});

		it.each([
			['its text follows the query', { create: 'query' }],
			['the filter does not touch it', { create: 'static', filterActionItems: false }]
		])('reaches the "Create" action with the keys when %s', async (_, props) => {
			const { input, onRun, open, type } = await setup(props);
			await open();
			await type('lon');

			// The results are not there yet: the text highlights nothing.
			expect(active(input)).toBeNull();
			await type('{Enter}');
			expect(onRun).not.toHaveBeenCalled();
			await type('{ArrowDown}');
			expect(active(input)).toBe('Create');
			await type('{Enter}');
			expect(onRun).toHaveBeenCalledExactlyOnceWith('create');
		});
	});

	describe('rows that are not old', () => {
		it('keeps the highlight while the same query loads its next page', async () => {
			const { input, screen, onSelect, open, type, answer } = await setup();
			await open();
			await type('l');
			await answer(['London', 'Lisbon']);
			await type('{ArrowDown}');
			expect(active(input)).toBe('Lisbon');

			screen.component.setPending(true);
			await frames();
			expect(active(input)).toBe('Lisbon');
			await type('{ArrowUp}{ArrowDown}{Enter}');
			expect(onSelect).toHaveBeenCalledExactlyOnceWith('lisbon');
		});

		it('selects at once without pending', async () => {
			const { input, onSelect, open, type } = await setup({ mark: 'never' });
			await open();
			await type('lon');
			expect(active(input)).toBe('London');
			await type('{Enter}');
			expect(onSelect).toHaveBeenCalledExactlyOnceWith('london');
		});

		it('keeps the highlight when pending starts later for something else', async () => {
			const { input, screen, open, type } = await setup({ mark: 'never' });
			await open();
			await type('lon');

			// For example, the consumer saves a selection.
			screen.component.setPending(true);
			await frames();
			expect(active(input)).toBe('London');
		});

		it('selects at once with a local filter and pending', async () => {
			const { input, onSelect, open, type } = await setup({ local: true });
			await open();
			await type('li');
			expect(active(input)).toBe('Lisbon');
			await type('{Enter}');
			expect(onSelect).toHaveBeenCalledExactlyOnceWith('lisbon');
		});

		it('takes the pointer and the keys during the first load', async () => {
			const { input, screen, onSelect, open } = await setup();
			screen.component.setPending(true);
			await open();
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => active(input)).not.toBeNull();
			await userEvent.keyboard('{Enter}');
			await expect.poll(() => onSelect.mock.calls.length).toBe(1);
		});
	});

	it('drops the direction of a key that found only old rows', async () => {
		const { input, onSelect, open, type, answer } = await setup({ autoHighlight: false });
		await open();
		await type('l');
		await type('{Escape}{ArrowUp}');
		await answer(['Cairo', 'Lima', 'Delhi']);

		expect(active(input)).toBeNull();
		await type('{Enter}');
		expect(onSelect).not.toHaveBeenCalled();
	});
});
