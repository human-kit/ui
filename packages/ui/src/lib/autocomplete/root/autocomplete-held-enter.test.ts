import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import AutocompleteServerResultsTest from './autocomplete-server-results-test.svelte';

// One press of `Enter` does one thing, however long the key stays down.

const frames = async () => {
	for (let i = 0; i < 4; i += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
};

async function setup(props: Record<string, unknown> = {}) {
	const onSelect = vi.fn();
	const onSubmit = vi.fn();
	const screen = await render(AutocompleteServerResultsTest, {
		local: true,
		mark: 'never',
		onSelect,
		onSubmit,
		...props
	});
	(screen.getByRole('searchbox').element() as HTMLInputElement).focus();
	await frames();
	const press = async (keys: string) => {
		await userEvent.keyboard(keys);
		await frames();
	};
	return { onSelect, onSubmit, press };
}

describe('Autocomplete with a held Enter', () => {
	it.each(['single', 'multiple'])('selects the row once, in the %s mode', async (selectionMode) => {
		const { onSelect, onSubmit, press } = await setup({ selectionMode });

		await press('{Enter>6/}');
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(['london']);
		expect(onSubmit).not.toHaveBeenCalled();

		await press('{Enter}');
		expect(onSelect).toHaveBeenCalledTimes(2);
	});

	it('submits the form once when no row has the highlight', async () => {
		const { onSelect, onSubmit, press } = await setup({ autoHighlight: false });

		await press('{Enter>6/}');
		expect(onSubmit).toHaveBeenCalledOnce();
		expect(onSelect).not.toHaveBeenCalled();
	});
});
