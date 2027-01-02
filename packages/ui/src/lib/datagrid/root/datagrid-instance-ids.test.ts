import { it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ManyRowsTest from './datagrid-many-rows-test.svelte';

it('gives no id of one grid to a second grid on the page', async () => {
	await render(ManyRowsTest, { disabledKeys: [1], disabledBehavior: 'selection' });
	await render(ManyRowsTest, { disabledKeys: [1], disabledBehavior: 'selection' });

	const ids = Array.from(document.querySelectorAll('body [id]')).map((element) => element.id);
	expect(new Set(ids).size).toBe(ids.length);

	// Each grid describes its cells with its own text.
	const described = Array.from(
		document.querySelectorAll('[data-testid="row-1"] :first-child[aria-describedby]')
	).map((element) => element.getAttribute('aria-describedby')!);
	expect(new Set(described).size).toBe(2);
	for (const id of described) {
		expect(document.getElementById(id)?.textContent?.trim()).toBeTruthy();
	}
});
