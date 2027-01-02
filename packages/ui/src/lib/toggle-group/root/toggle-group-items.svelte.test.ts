import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ToggleGroupItemsTest from './toggle-group-items-test.svelte';
import ToggleGroupReplaceTest from './toggle-group-replace-test.svelte';

const toggle = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const selected = () =>
	Array.from(document.querySelectorAll('[aria-pressed="true"]'), (button) =>
		button.getAttribute('data-testid')
	);
const focused = () => document.activeElement?.getAttribute('data-testid');

it('keeps a tab stop when a toggle comes before the first one, with no selection', async () => {
	const screen = await render(ToggleGroupItemsTest, { items: ['b', 'c'] });
	await screen.rerender({ items: ['a', 'b', 'c'] });

	await userEvent.tab();
	expect(focused()).toBe('a');
	await userEvent.tab();
	expect(focused()).not.toBe('b');
});

it('leaves a shortcut of the browser alone, such as Alt and an arrow', async () => {
	await render(ToggleGroupItemsTest, { items: ['a', 'b'] });
	const prevented: boolean[] = [];
	const onKeyDown = (event: KeyboardEvent) => prevented.push(event.defaultPrevented);
	window.addEventListener('keydown', onKeyDown);
	await userEvent.tab();
	await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}{Control>}{End}{/Control}');
	window.removeEventListener('keydown', onKeyDown);

	expect(focused()).toBe('a');
	expect(prevented).not.toContain(true);
});

it('follows a value that comes after the mount, and one that changes in place', async () => {
	let value = $state<(string | number)[] | undefined>();
	await render(ToggleGroupItemsTest, {
		props: {
			items: ['a', 'b', 'c'],
			selectionMode: 'multiple',
			defaultValue: ['a'],
			get value() {
				return value;
			},
			set value(next) {
				value = next;
			}
		}
	});
	expect(selected()).toEqual(['a']);

	value = ['b'];
	await expect.poll(selected).toEqual(['b']);
	value.push('c');
	await expect.poll(selected).toEqual(['b', 'c']);

	await userEvent.click(toggle('a'));
	expect(value).toEqual(['a', 'b', 'c']);
	value.splice(0, 2);
	await expect.poll(selected).toEqual(['c']);

	value = [];
	await expect.poll(selected).toEqual([]);
});

// The fixture binds the group, and its own parent gives no value: Svelte forgets there what the group
// wrote when a prop changes.
it('keeps the selection when the component that binds it gets new props', async () => {
	const screen = await render(ToggleGroupItemsTest, { items: ['a', 'b'] });
	await userEvent.click(toggle('b'));
	await screen.rerender({ items: ['a', 'b', 'c'] });
	expect(selected()).toEqual(['b']);
});

describe('a toggle that takes the place of another one with the same value', () => {
	it.each(['branch', 'keys'] as const)('keeps the value and the keyboard: %s', async (kind) => {
		const changes: unknown[] = [];
		const onChange = (value: unknown) => changes.push(value);
		const screen = await render(ToggleGroupReplaceTest, { kind, onChange });
		await screen.rerender({ version: 1 });

		expect(selected()).toEqual(['a']);
		expect(changes).toEqual([]);
		await userEvent.tab();
		expect(focused()).toBe('a');
		await userEvent.keyboard('{ArrowRight} ');
		expect(focused()).toBe('b');
		expect(changes).toEqual([['a', 'b']]);
	});

	it('works while the old one fades out', async () => {
		const changes: unknown[] = [];
		const onChange = (value: unknown) => changes.push(value);
		const screen = await render(ToggleGroupReplaceTest, { kind: 'transition', onChange });
		await screen.rerender({ version: 1 });
		expect(document.querySelectorAll('[data-testid="a"]')).toHaveLength(2);
		await expect.poll(() => document.querySelectorAll('[data-testid="a"]').length).toBe(1);

		expect(selected()).toEqual(['a']);
		expect(changes).toEqual([]);
		await userEvent.click(toggle('a'));
		expect(changes).toEqual([[]]);
	});

	it('moves the values in a list with no keys', async () => {
		const changes: unknown[] = [];
		const onChange = (value: unknown) => changes.push(value);
		const screen = await render(ToggleGroupReplaceTest, { kind: 'no keys', onChange });
		await userEvent.tab();
		expect(focused()).toBe('a');

		await screen.rerender({ items: ['b', 'c', 'a'] });
		expect(selected()).toEqual(['a']);
		// The element with the focus has the value of its new place.
		expect(focused()).toBe('b');
		expect(document.activeElement?.hasAttribute('data-focused')).toBe(true);
		await userEvent.keyboard('{ArrowRight}');
		expect(focused()).toBe('c');

		await screen.rerender({ items: ['c', 'a'] });
		expect(selected()).toEqual(['a']);
		expect(changes).toEqual([]);

		await screen.rerender({ items: ['c', 'd'] });
		expect(selected()).toEqual([]);
		expect(changes).toEqual([[]]);
	});

	it('still rejects two toggles with one value', async () => {
		const screen = await render(ToggleGroupReplaceTest, { kind: 'no keys' });
		await expect(screen.rerender({ items: ['a', 'b', 'b'] })).rejects.toThrow(
			'Toggle.Root values must be unique'
		);
	});
});
