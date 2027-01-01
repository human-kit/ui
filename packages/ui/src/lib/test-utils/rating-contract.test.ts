import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from './axe.js';
import Rating from './rating-contract-test.svelte';

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const hidden = () => document.querySelector<HTMLInputElement>('input[name="quality"]')!;

describe('rating', () => {
	it.each([
		['whole items', {}],
		['half items', { precision: 0.5 }],
		['disabled', { disabled: true }],
		['readonly', { readonly: true }],
		['required', { required: true }]
	] as const)('has no axe violation with %s', async (_name, props) => {
		await render(Rating, { defaultValue: 3, ...props });
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['whole items', {}, 'radiogroup'],
		['half items', { precision: 0.5 }, 'slider']
	] as const)('has the role of %s', async (_name, props, role) => {
		await render(Rating, { defaultValue: 3, ...props });
		expect(
			byId('root').getAttribute('role') ??
				byId('root').querySelector(`[role="${role}"]`)?.getAttribute('role')
		).toBe(role);
	});

	it.each([
		['a click on the third item', 2, 3],
		['a click on the first item', 0, 1],
		['a click on the last item', 4, 5]
	])('sets the value with %s', async (_name, index, expected) => {
		const onChange = vi.fn();
		await render(Rating, { onChange });
		await userEvent.click(byId(`item-${index}`));
		await expect.poll(() => onChange.mock.lastCall?.[0]).toBe(expected);
		expect(hidden().value).toBe(String(expected));
	});

	it('clears the value with a second click on the same item when allowClear is on', async () => {
		await render(Rating, { defaultValue: 3 });
		await userEvent.click(byId('item-2'));
		await expect.poll(() => hidden().value).toBe('0');
	});

	it('keeps the value with a second click when allowClear is off', async () => {
		await render(Rating, { defaultValue: 3, allowClear: false });
		await userEvent.click(byId('item-2'));
		await settle();
		expect(hidden().value).toBe('3');
	});

	it.each([
		['ArrowRight', '{ArrowRight}', 4],
		['ArrowLeft', '{ArrowLeft}', 2],
		['ArrowUp', '{ArrowUp}', 4],
		['ArrowDown', '{ArrowDown}', 2],
		['Home', '{Home}', 1],
		['End', '{End}', 5],
		['Delete', '{Delete}', 0],
		['Backspace', '{Backspace}', 0]
	])('moves from 3 with %s', async (_name, keys, expected) => {
		await render(Rating, { defaultValue: 3 });
		(document.querySelector('[role="radio"][aria-checked="true"]') as HTMLElement).focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => hidden().value).toBe(String(expected));
	});

	it('follows the text direction with the horizontal arrows', async () => {
		await render(Rating, { defaultValue: 3, dir: 'rtl' });
		(document.querySelector('[role="radio"][aria-checked="true"]') as HTMLElement).focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => hidden().value).toBe('2');
	});

	it.each([
		['ArrowRight', '{ArrowRight}', 3.5],
		['ArrowLeft', '{ArrowLeft}', 2.5]
	])('steps by the precision with %s', async (_name, keys, expected) => {
		await render(Rating, { defaultValue: 3, precision: 0.5 });
		(document.querySelector('[role="slider"]') as HTMLElement).focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => hidden().value).toBe(String(expected));
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('ignores clicks and keys when it is %s', async (_name, props) => {
		const onChange = vi.fn();
		await render(Rating, { defaultValue: 3, onChange, ...props });
		for (const type of ['pointerdown', 'pointerup', 'click']) {
			byId('item-4').dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1 }));
		}
		(document.querySelector('[role="radio"]') as HTMLElement | null)?.focus();
		await userEvent.keyboard('{ArrowRight}{End}');
		await settle();
		expect(onChange).not.toHaveBeenCalled();
		expect(hidden().value).toBe('3');
	});

	it('shows the value of the owner and lets it refuse a change', async () => {
		const onChange = vi.fn();
		await render(Rating, { value: 2, controlledValue: true, onChange });
		expect(hidden().value).toBe('2');
		await userEvent.click(byId('item-4'));
		await expect.poll(() => onChange.mock.lastCall?.[0]).toBe(5);
		expect(hidden().value).toBe('2');
	});

	it('writes the value in the output', async () => {
		await render(Rating, { defaultValue: 4 });
		expect(byId('output').textContent).toContain('4');
	});

	it.each([
		['one item', 1],
		['ten items', 10]
	])('draws %s', async (_name, count) => {
		await render(Rating, { count, defaultValue: 1 });
		expect(document.querySelectorAll('[data-testid^="item-"]').length).toBe(count);
	});
});
