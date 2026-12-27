import { pressBack } from '../../test-utils/android-back.js';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxBackTest from './combobox-back-test.svelte';

// Back on Android gives the result of `Escape`. A browser without `CloseWatcher` has no Back.
const isSupported = 'CloseWatcher' in window;

const input = () => document.querySelector<HTMLInputElement>('input')!;
const list = () => document.querySelector<HTMLElement>('[data-combobox-popover]');
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 20));

afterEach(async () => {
	cleanup();
	await nextTask();
});

/** Opens the list with typed text, runs `between`, closes it, and gives what the user then has. */
async function typeAndClose(
	props: Record<string, unknown>,
	close: () => Promise<void>
) {
	const calls: string[] = [];
	render(ComboBoxBackTest, { ...props, onCall: (call: string) => calls.push(call) });
	await userEvent.click(input());
	await userEvent.keyboard('{End}zz');
	await expect.poll(list).toBeTruthy();
	calls.length = 0;

	await close();

	await expect.poll(list).toBeNull();
	await nextTask();
	const result = {
		text: input().value,
		hasFocus: document.activeElement === input(),
		calls: [...calls]
	};
	cleanup();
	await nextTask();
	return result;
}

describe.runIf(isSupported)('ComboBox closed by Back', () => {
	it.each(
		(['single', 'multiple'] as const).flatMap((selectionMode) =>
			[false, true].flatMap((controlled) =>
				[true, false].map((selected) => ({ selectionMode, controlled, selected }))
			)
		)
	)('gives the result of Escape: %o', async (props) => {
		const escape = await typeAndClose(props, () => userEvent.keyboard('{Escape}'));
		const back = await typeAndClose(props, pressBack);

		expect(back).toEqual(escape);
		// An owner of the text hears no label back: its text stays, after `Escape` too.
		const isSelected = props.selectionMode === 'single' && props.selected;
		const text = !isSelected ? '' : props.controlled ? 'Colombiazz' : 'Colombia';
		expect(back.text).toBe(text);
		expect(back.hasFocus).toBe(true);
		expect(back.calls.filter((call) => call.startsWith('open'))).toEqual(['open false']);
		expect(back.calls.filter((call) => call.startsWith('value'))).toEqual([]);
	});

	it('keeps the typed text with shouldCloseOnBlur false, as Escape does', async () => {
		const props = { shouldCloseOnBlur: false };
		const escape = await typeAndClose(props, () => userEvent.keyboard('{Escape}'));
		const back = await typeAndClose(props, pressBack);

		expect(back).toEqual(escape);
		expect(back.text).toBe('Colombiazz');
	});
});
