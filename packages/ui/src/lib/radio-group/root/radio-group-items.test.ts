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

it('follows a value that comes after the mount', async () => {
	const screen = await render(RadioGroupItemsTest, { items: ['a', 'b'], defaultValue: 'a' });
	expect(checked()).toEqual(['a']);

	await screen.rerender({ value: 'b' });
	expect(checked()).toEqual(['b']);
	await screen.rerender({ value: null });
	expect(checked()).toEqual([]);
});

// The fixture binds the group, and its own parent gives no value: Svelte forgets there what the group
// wrote when a prop changes.
it('keeps the selection when the component that binds it gets new props', async () => {
	const screen = await render(RadioGroupItemsTest, { items: ['a', 'b'] });
	await userEvent.click(document.querySelector('[data-testid="b"]')!);
	await screen.rerender({ items: ['a', 'b', 'c'] });
	expect(checked()).toEqual(['b']);
});

it('keeps the value in the form after a press on a label of a read-only group', async () => {
	await render(RadioGroupItemsTest, {
		items: ['a', 'b'],
		value: 'a',
		name: 'item',
		readonly: true
	});
	await userEvent.click(document.querySelector('[data-testid="label-b"]')!);

	expect(checked()).toEqual(['a']);
	const form = document.querySelector<HTMLFormElement>('[data-testid="form"]')!;
	expect(new FormData(form).get('item')).toBe('a');
});

it('leaves a read-only group with one Tab, also from a radio that is not checked', async () => {
	await render(RadioGroupItemsTest, { items: ['a', 'b', 'c'], value: 'c', readonly: true });
	await userEvent.tab();
	expect(focused()).toBe('c');
	await userEvent.keyboard('{ArrowUp}');
	expect(focused()).toBe('b');

	await userEvent.tab();
	expect(document.activeElement?.textContent).toBe('Save');
	await userEvent.tab({ shift: true });
	expect(focused()).toBe('c');
});

it('keeps its value in a disabled fieldset, as a native radio does', async () => {
	const changes: string[] = [];
	const screen = await render(RadioGroupItemsTest, {
		items: ['a', 'b'],
		value: 'a',
		fieldsetDisabled: true,
		onChange: (value) => changes.push(value)
	});
	const radio = document.querySelector<HTMLElement>('[data-testid="b"]')!;

	await userEvent.click(radio);
	radio.focus();
	await userEvent.keyboard(' {ArrowUp}{ArrowDown}');
	expect(checked()).toEqual(['a']);
	expect(changes).toEqual([]);

	await screen.rerender({ fieldsetDisabled: false });
	await userEvent.click(radio);
	expect(changes).toEqual(['b']);
});

it('leaves a shortcut of the browser alone, such as Alt and an arrow', async () => {
	await render(RadioGroupItemsTest, { items: ['a', 'b'], value: 'a' });
	const prevented: boolean[] = [];
	const onKeyDown = (event: KeyboardEvent) => prevented.push(event.defaultPrevented);
	window.addEventListener('keydown', onKeyDown);
	await userEvent.tab();
	await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}{Control>}{End}{/Control}');
	window.removeEventListener('keydown', onKeyDown);

	expect(checked()).toEqual(['a']);
	expect(prevented).not.toContain(true);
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
