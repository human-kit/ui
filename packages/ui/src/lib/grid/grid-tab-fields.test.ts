import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Test from './grid-tab-fields-test.svelte';

describe('Grid with a field in each cell and no keys of its own', () => {
	it('goes through all the fields with Tab, also the ones out of view', async () => {
		const { container } = render(Test);
		container.querySelector<HTMLElement>('[aria-label="c0 0"]')!.focus();
		const seen: (string | null)[] = [];
		for (let k = 0; k < 22; k++) {
			await userEvent.tab();
			seen.push(document.activeElement!.getAttribute('aria-label'));
			await new Promise((resolve) => requestAnimationFrame(resolve));
		}
		expect(seen).toEqual([
			...Array.from({ length: 19 }, (_, k) => `c${k + 1} 0`),
			'c0 1',
			'c1 1',
			'c2 1'
		]);
		await userEvent.tab({ shift: true });
		await userEvent.tab({ shift: true });
		await userEvent.tab({ shift: true });
		expect(document.activeElement!.getAttribute('aria-label')).toBe('c19 0');
	});
});
