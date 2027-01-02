import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import RadioGroupItemsTest from './radio-group-items-test.svelte';
import RadioGroupReplaceTest from './radio-group-replace-test.svelte';

const focused = () => document.activeElement?.getAttribute('data-testid');
const checked = () =>
	Array.from(document.querySelectorAll('[role="radio"][aria-checked="true"]'), (radio) =>
		radio.getAttribute('data-testid')
	);
const groupValue = () =>
	document.querySelector('[data-testid="group"]')!.getAttribute('data-value');

it('keeps a tab stop when a radio comes before the first one, with no selection', async () => {
	const screen = await render(RadioGroupItemsTest, { items: ['b', 'c'] });
	await screen.rerender({ items: ['a', 'b', 'c'] });

	await userEvent.tab();
	expect(focused()).toBe('a');
	await userEvent.tab();
	expect(focused()).not.toBe('b');
});

describe('a radio that takes the place of another one with the same value', () => {
	it.each(['branch', 'keys'] as const)('keeps the value and the keyboard: %s', async (kind) => {
		const screen = await render(RadioGroupReplaceTest, { kind });
		await screen.rerender({ kind, version: 1 });

		expect(checked()).toEqual(['a']);
		await userEvent.tab();
		expect(focused()).toBe('a');
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toBe('b');
		expect(groupValue()).toBe('b');
	});

	it('works while the old one fades out', async () => {
		const screen = await render(RadioGroupReplaceTest, { kind: 'transition' });
		await screen.rerender({ kind: 'transition', version: 1 });
		expect(document.querySelectorAll('[data-testid="a"]')).toHaveLength(2);
		await expect.poll(() => document.querySelectorAll('[data-testid="a"]').length).toBe(1);

		expect(checked()).toEqual(['a']);
		await userEvent.tab();
		expect(focused()).toBe('a');
		await userEvent.keyboard('{ArrowDown}');
		expect(groupValue()).toBe('b');
	});

	it('moves the values in a list with no keys', async () => {
		const screen = await render(RadioGroupReplaceTest, { kind: 'no keys' });
		await userEvent.tab();
		expect(focused()).toBe('a');

		await screen.rerender({ kind: 'no keys', items: ['b', 'c', 'a'] });
		expect(checked()).toEqual(['a']);
		expect(groupValue()).toBe('a');
		// The element with the focus has the value of its new place.
		expect(focused()).toBe('b');
		expect(document.activeElement?.hasAttribute('data-focused')).toBe(true);
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toBe('c');

		await screen.rerender({ kind: 'no keys', items: ['a', 'c'] });
		expect(groupValue()).toBe('c');
		expect(checked()).toEqual(['c']);
	});

	it('still rejects two radios with one value', async () => {
		const screen = await render(RadioGroupReplaceTest, { kind: 'no keys' });
		await expect(screen.rerender({ kind: 'no keys', items: ['a', 'b', 'b'] })).rejects.toThrow(
			'RadioGroup.Item values must be unique'
		);
	});
});
