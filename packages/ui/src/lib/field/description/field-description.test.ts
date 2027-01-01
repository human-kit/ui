import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import FieldTest from '../root/field-test.svelte';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const input = () => element('input') as HTMLInputElement;

describe('Field.Description', () => {
	it('keeps a persistent description next to the error', async () => {
		await render(FieldTest, { persistent: true, error: 'Not a city' });
		await tick();
		expect(element('description').hidden).toBe(false);
		expect(input().getAttribute('aria-describedby')).toBe(
			`${element('description').id} ${element('error').id}`
		);
	});
});
