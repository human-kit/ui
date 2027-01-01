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
	close: () => Promise<void>,
	between?: () => void
) {
	const calls: string[] = [];
	await render(ComboBoxBackTest, { ...props, onCall: (call: string) => calls.push(call) });
	await userEvent.click(input());
	await userEvent.keyboard('{End}zz');
	await expect.poll(list).toBeTruthy();
	between?.();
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

/**
 * The order of a tap on Android: the mouse events come after the release of the pointer. A desktop
 * browser gives them the other way, thus the test sends them.
 */
function tapTextOfList() {
	const text = list()!.querySelector('p')!;
	for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) {
		const Event = type.startsWith('pointer') ? PointerEvent : MouseEvent;
		text.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
	}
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

	it.each([
		['Back', pressBack],
		['Escape', () => userEvent.keyboard('{Escape}')]
	])('drops the typed text on %s after a tap in the list', async (_, close) => {
		const result = await typeAndClose({}, close, tapTextOfList);

		expect(result.text).toBe('Colombia');
	});

	it('keeps the typed text with shouldCloseOnBlur false, as Escape does', async () => {
		const props = { shouldCloseOnBlur: false };
		const escape = await typeAndClose(props, () => userEvent.keyboard('{Escape}'));
		const back = await typeAndClose(props, pressBack);

		expect(back).toEqual(escape);
		expect(back.text).toBe('Colombiazz');
	});
});
