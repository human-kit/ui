import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import CheckboxGroupItemsTest from './checkbox-group-items-test.svelte';
import CheckboxGroupReplaceTest from './checkbox-group-replace-test.svelte';

const COUNT = 200;
const many = Array.from({ length: COUNT }, (_, index) => `v${index}`);

const checked = () =>
	Array.from(document.querySelectorAll('[role="checkbox"][aria-checked="true"]'), (box) =>
		box.getAttribute('data-testid')
	);
const box = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

afterEach(() => vi.restoreAllMocks());

// Each box that left put the other boxes in order and reported a change: a filter that left 10 of
// 1,000 selected boxes stopped the page for more than a minute.
it('reports one change for the boxes that leave together', async () => {
	const changes: string[][] = [];
	const screen = await render(CheckboxGroupItemsTest, {
		items: many,
		value: many,
		onChange: (value) => changes.push(value)
	});
	const compare = vi.spyOn(Node.prototype, 'compareDocumentPosition');
	await screen.rerender({ items: ['v1', 'v5'] });

	expect(changes).toEqual([['v1', 'v5']]);
	expect(compare.mock.calls.length).toBeLessThan(COUNT);
});

it('follows a value that comes after the mount, and one that changes in place', async () => {
	let value = $state<string[] | undefined>();
	await render(CheckboxGroupItemsTest, {
		props: {
			items: ['a', 'b', 'c'],
			defaultValue: ['a'],
			get value() {
				return value;
			},
			set value(next) {
				value = next;
			}
		}
	});
	expect(checked()).toEqual(['a']);

	value = ['b'];
	await expect.poll(checked).toEqual(['b']);
	value.push('c');
	await expect.poll(checked).toEqual(['b', 'c']);

	await userEvent.click(box('a'));
	expect(value).toEqual(['a', 'b', 'c']);
	value.splice(0, 2);
	await expect.poll(checked).toEqual(['c']);

	value = [];
	await expect.poll(checked).toEqual([]);
});

// The fixture binds the group, and its own parent gives no value: Svelte forgets there what the group
// wrote when a prop changes.
it('keeps the selection when the component that binds it gets new props', async () => {
	const screen = await render(CheckboxGroupItemsTest, { items: ['a', 'b'] });
	await userEvent.click(box('b'));
	await screen.rerender({ items: ['a', 'b', 'c'] });
	expect(checked()).toEqual(['b']);
});

describe('a checkbox that takes the place of another one with the same value', () => {
	it.each(['branch', 'keys'] as const)('keeps the value: %s', async (kind) => {
		const changes: string[][] = [];
		const onChange = (value: string[]) => changes.push(value);
		const screen = await render(CheckboxGroupReplaceTest, { kind, onChange });
		await screen.rerender({ version: 1 });

		expect(checked()).toEqual(['a']);
		expect(changes).toEqual([]);
		await userEvent.click(box('a'));
		await userEvent.click(box('b'));
		expect(changes).toEqual([[], ['b']]);
	});

	it('works while the old one fades out', async () => {
		const changes: string[][] = [];
		const onChange = (value: string[]) => changes.push(value);
		const screen = await render(CheckboxGroupReplaceTest, { kind: 'transition', onChange });
		await screen.rerender({ version: 1 });
		expect(document.querySelectorAll('[data-testid="a"]')).toHaveLength(2);
		await expect.poll(() => document.querySelectorAll('[data-testid="a"]').length).toBe(1);

		expect(checked()).toEqual(['a']);
		expect(changes).toEqual([]);
		await userEvent.click(box('a'));
		expect(changes).toEqual([[]]);
	});

	it('moves the values in a list with no keys', async () => {
		const changes: string[][] = [];
		const onChange = (value: string[]) => changes.push(value);
		const screen = await render(CheckboxGroupReplaceTest, { kind: 'no keys', onChange });

		await screen.rerender({ items: ['b', 'c', 'a'] });
		expect(checked()).toEqual(['a']);
		await screen.rerender({ items: ['c', 'a'] });
		expect(checked()).toEqual(['a']);
		expect(changes).toEqual([]);

		await screen.rerender({ items: ['c', 'd'] });
		expect(checked()).toEqual([]);
		expect(changes).toEqual([[]]);
	});

	it('still rejects two checkboxes with one value', async () => {
		const screen = await render(CheckboxGroupReplaceTest, { kind: 'no keys' });
		await expect(screen.rerender({ items: ['a', 'b', 'b'] })).rejects.toThrow(
			'Checkbox.Root values must be unique'
		);
	});
});
