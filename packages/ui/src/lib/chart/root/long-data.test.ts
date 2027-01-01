import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LongDataTest from './long-data-test.svelte';

it('makes the scales of a very long set of rows', async () => {
	await render(LongDataTest);
	const ticks = [...document.querySelectorAll('[data-tick] text')].map((text) => text.textContent);
	expect(ticks[0]).toBe('0');
	expect(ticks.at(-1)).toBe('100');
});
