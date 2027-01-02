import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import AutocompleteTest from '../autocomplete/root/autocomplete-test.svelte';
import ComboBoxTest from '../combobox/root/combobox-test.svelte';

// The focus stays in the text field while a key moves the highlight of the list under it. A key
// that edits or selects text must stay with the field, in every component with such a list.

const input = () => document.querySelector<HTMLInputElement>('input[role="combobox"], input')!;
const highlighted = () => input().getAttribute('aria-activedescendant');

async function openList(name: 'ComboBox' | 'Autocomplete') {
	if (name === 'ComboBox') await render(ComboBoxTest);
	else await render(AutocompleteTest);
	await userEvent.click(input());
	// A ComboBox shows its list as the user types. The list of an Autocomplete is always there.
	if (name === 'ComboBox') await userEvent.keyboard('a');
	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(highlighted).toBeTruthy();
}

const KEYS = ['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
const MODIFIERS = ['shiftKey', 'ctrlKey', 'altKey', 'metaKey'] as const;

describe.each(['ComboBox', 'Autocomplete'] as const)('%s and the keys of the text', (name) => {
	it('does not take a key with a modifier', async () => {
		await openList(name);
		const before = highlighted();
		for (const modifier of MODIFIERS) {
			for (const key of KEYS) {
				const event = new KeyboardEvent('keydown', {
					key,
					bubbles: true,
					cancelable: true,
					[modifier]: true
				});
				input().dispatchEvent(event);
				expect(event.defaultPrevented, `${modifier} ${key}`).toBe(false);
			}
		}
		expect(highlighted()).toBe(before);
	});

	it('selects the text with Shift+Home', async () => {
		await openList(name);
		await userEvent.fill(input(), 'a');
		await userEvent.keyboard('{Shift>}{Home}{/Shift}');
		expect([input().selectionStart, input().selectionEnd]).toEqual([0, 1]);
	});

	it('still moves the highlight with a key without a modifier', async () => {
		await openList(name);
		const first = highlighted();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(highlighted).not.toBe(first);
		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(highlighted).toBe(first);
	});
});

describe('a closed ComboBox', () => {
	it('opens with Alt+ArrowDown', async () => {
		await render(ComboBoxTest);
		input().focus();
		await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
		await expect.poll(() => input().getAttribute('aria-expanded')).toBe('true');
	});

	it('leaves Shift+ArrowDown to the text', async () => {
		await render(ComboBoxTest);
		input().focus();
		await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(input().getAttribute('aria-expanded')).toBe('false');
	});
});
