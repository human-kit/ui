import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxServerResultsTest from './combobox-server-results-test.svelte';

// One press of `Enter` does one thing, however long the key stays down.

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
	const onSelect = vi.fn();
	const onRun = vi.fn();
	const onSubmit = vi.fn();
	const screen = await render(ComboBoxServerResultsTest, {
		local: true,
		mark: 'never',
		onSelect,
		onRun,
		onSubmit,
		...props
	});
	const input = screen.getByRole('combobox').element() as HTMLInputElement;
	input.focus();
	const press = async (keys: string) => {
		await userEvent.keyboard(keys);
		await frames();
	};
	const open = async () => {
		await press('{ArrowDown}');
		await expect.poll(() => input.getAttribute('aria-activedescendant')).not.toBeNull();
	};
	return { input, onSelect, onRun, onSubmit, press, open };
}

const isOpen = (input: HTMLInputElement) => input.getAttribute('aria-expanded') === 'true';

describe('ComboBox with a held Enter', () => {
	it.each(['single', 'multiple'])(
		'opens the list and selects nothing, in the %s mode',
		async (selectionMode) => {
			const { input, onSelect, onSubmit, press } = await setup({ selectionMode });

			await press('{Enter>6/}');
			expect(isOpen(input)).toBe(true);
			expect(onSelect).not.toHaveBeenCalled();
			expect(onSubmit).not.toHaveBeenCalled();
		}
	);

	it('selects once and does not open the list again', async () => {
		const { input, onSelect, onSubmit, press, open } = await setup();
		await open();

		await press('{Enter>6/}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith('london');
		expect(isOpen(input)).toBe(false);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('toggles the row once in the multiple mode', async () => {
		const { onSelect, press, open } = await setup({ selectionMode: 'multiple' });
		await open();

		await press('{Enter>6/}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['london']);

		await press('{Enter}');
		expect(onSelect).toHaveBeenCalledTimes(2);
	});

	it('runs an action once', async () => {
		const { onRun, press, open } = await setup({ asActions: true });
		await open();

		await press('{Enter>6/}');
		expect(onRun).toHaveBeenCalledExactlyOnceWith('london');
	});
});
