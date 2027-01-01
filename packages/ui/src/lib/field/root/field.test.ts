import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import FieldTest from './field-test.svelte';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const input = () => element('input') as HTMLInputElement;
const describedBy = () => input().getAttribute('aria-describedby');

describe('Field', () => {
	it('gives the element of each part to a reference that is undefined', async () => {
		await render(FieldTest, {});
		await expect.poll(() => element('elements').textContent?.trim()).toBe('div,label,div,div');
	});

	it('names no part that is not there', async () => {
		const screen = await render(FieldTest, { showDescription: false, showLabel: false });
		await tick();
		expect(input().hasAttribute('aria-describedby')).toBe(false);
		expect(input().hasAttribute('aria-labelledby')).toBe(false);
		await screen.rerender({ showDescription: true, showLabel: true });
		expect(describedBy()).toBe(element('description').id);
		expect(input().getAttribute('aria-labelledby')).toBe(element('label').id);
	});

	it('keeps what the control says about itself', async () => {
		await render(FieldTest, { inputId: 'mine', describedBy: 'own', ariaLabel: 'Town' });
		await tick();
		expect(input().id).toBe('mine');
		expect((element('label') as HTMLLabelElement).htmlFor).toBe('mine');
		expect(input().hasAttribute('aria-labelledby')).toBe(false);
		expect(describedBy()).toBe(`own ${element('description').id}`);
	});

	it('shows when the user was in the field and changed it', async () => {
		await render(FieldTest, {});
		await userEvent.click(input());
		expect(element('field').hasAttribute('data-touched')).toBe(false);
		await userEvent.keyboard('a');
		expect(element('field').getAttribute('data-dirty')).toBe('true');
		await userEvent.tab();
		expect(element('field').getAttribute('data-touched')).toBe('true');
	});
});
