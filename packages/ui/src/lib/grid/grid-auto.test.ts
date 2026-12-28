import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Auto from './grid-auto-test.svelte';

const texts = (selector: string) =>
	[...document.querySelectorAll<HTMLElement>(selector)].map((e) => e.textContent!.trim());
const settle = () => new Promise((r) => setTimeout(r, 80));

describe('Grid without columns', () => {
	it('makes a column for each field with simple values', async () => {
		await page.viewport(900, 700);
		render(Auto, {});
		await settle();
		expect(texts('[data-grid-header] [role=columnheader]')).toEqual([
			'Id',
			'Unit price',
			'Created at',
			'Name'
		]);
		expect(texts('[data-grid-body] .hkg-c')).toEqual(['1000', '1.234,5', '2/1/2026', 'Ada']);
		expect(await axeViolations()).toBe('');
	});

	it('makes them when the rows come later', async () => {
		render(Auto, { later: true });
		await settle();
		(window as unknown as { autoTest: { load(): void } }).autoTest.load();
		await settle();
		expect(texts('[data-grid-header] [role=columnheader]')).toHaveLength(4);
		expect(texts('[data-grid-body] .hkg-c').at(-1)).toBe('Ada');
	});
});
