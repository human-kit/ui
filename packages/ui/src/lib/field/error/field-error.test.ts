import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import FieldTest from '../root/field-test.svelte';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const input = () => element('input') as HTMLInputElement;

describe('Field.Error', () => {
	it('gives an error the place of the description, with no change of the live region', async () => {
		const screen = await render(FieldTest, {});
		await tick();
		const error = element('error');
		expect(error.getAttribute('aria-live')).toBe('polite');
		expect(error.textContent?.trim()).toBe('');
		expect(input().getAttribute('aria-describedby')).toBe(element('description').id);

		await screen.rerender({ error: ['Not a city', 'Too short'], list: true });
		expect(element('error')).toBe(error);
		expect(error.querySelectorAll('li')).toHaveLength(2);
		expect(element('description').hidden).toBe(true);
		expect(input().getAttribute('aria-describedby')).toBe(error.id);
		expect(element('field').getAttribute('data-invalid')).toBe('true');
	});
});
