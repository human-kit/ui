import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import PinInputTest from './pin-input-test.svelte';
import PinInputFormTest from './pin-input-form-test.svelte';

const FIXTURE = 'src/lib/pin-input/root/pin-input-form-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

async function hydrated(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	const page = target;
	const before = page.querySelector('[data-pin-input-value]');
	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(PinInputFormTest, { target: page, props });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	return { page, before };
}

describe('PinInput, hydrated', () => {
	it('keeps the hidden input of the server after the cells, and follows the value', async () => {
		const { page, before } = await hydrated({ defaultValue: '12' });
		const root = page.querySelector('[data-testid="root"]') as HTMLElement;
		const hidden = page.querySelector('[data-pin-input-value]') as HTMLInputElement;

		expect(hidden).toBe(before);
		expect(root.lastElementChild).toBe(hidden);
		expect(hidden.name).toBe('code');
		expect(hidden.value).toBe('12');

		const cell = page.querySelector('[data-testid="cell-2"]') as HTMLInputElement;
		cell.value = '3';
		cell.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();

		expect(hidden.value).toBe('123');
	});

	describe('with text from before', () => {
		/** The page of the server, with `texts` in its cells before the script runs. */
		async function typed(texts: string[], focus: string) {
			const onComplete = vi.fn();
			target = document.createElement('div');
			target.innerHTML = await commands.renderOnServer(
				'src/lib/pin-input/root/pin-input-test.svelte',
				{ otp: true }
			);
			document.body.append(target);
			const page = target;
			const cells = [...page.querySelectorAll<HTMLInputElement>('[data-pin-input-cell]')];
			texts.forEach((text, index) => (cells[index].value = text));
			page.querySelector<HTMLElement>(`[data-testid="${focus}"]`)!.focus();
			app = hydrate(PinInputTest, { target: page, props: { otp: true, onComplete } });
			flushSync();
			const values = () => cells.map((cell) => cell.value).join('|');
			const focused = () => document.activeElement?.getAttribute('data-testid');
			return { values, focused, onComplete };
		}

		it('spreads the code of a message across the cells', async () => {
			const { values, focused, onComplete } = await typed(['1234'], 'cell-0');

			await expect.poll(values).toBe('1|2|3|4');
			expect(onComplete).toHaveBeenCalledExactlyOnceWith('1234');
			expect(focused()).toBe('cell-3');
		});

		it('keeps the characters of two cells, and moves to the next one', async () => {
			const { values, focused } = await typed(['1', '2'], 'cell-1');

			await expect.poll(values).toBe('1|2||');
			expect(focused()).toBe('cell-2');
		});

		it('leaves the focus in the field where the person is now', async () => {
			const { values, focused } = await typed(['1', '2'], 'after');

			await expect.poll(values).toBe('1|2||');
			expect(focused()).toBe('after');
		});
	});

	it('drops the hidden input without a name', async () => {
		const { page } = await hydrated({ defaultValue: '12', name: '' });

		expect(page.querySelector('[data-pin-input-value]')).toBeNull();
	});
});
