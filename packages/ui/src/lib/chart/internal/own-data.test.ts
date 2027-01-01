import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import OwnDataTest from './own-data-test.svelte';

const MARKS = ['Bar', 'Line', 'Area', 'Dot'] as const;

/** The categories on the band axis, in the order of their places. */
async function categories(side: 'left' | 'top' = 'left') {
	await tick();
	const labels = [...document.querySelectorAll('[data-tick] text')];
	return labels
		.map((text) => ({ name: text.textContent, box: text.getBoundingClientRect() }))
		.sort((a, b) => a.box[side] - b.box[side])
		.map(({ name }) => name);
}

describe('Chart: a mark with its own rows', () => {
	// The series come one after the other, and the categories must not: `z` is the last one.
	const data = [
		{ s: 'a', k: 'x', v: 1 },
		{ s: 'b', k: 'y', v: 2 },
		{ s: 'a', k: 'z', v: 3 }
	];

	it.each(MARKS)('has the categories of a %s in the order of the rows', async (mark) => {
		await render(OwnDataTest, { mark, data });
		expect(await categories()).toEqual(['x', 'y', 'z']);
	});

	it('has the categories of a horizontal bar in the order of the rows', async () => {
		await render(OwnDataTest, { mark: 'Bar', data, horizontal: true });
		expect(await categories('top')).toEqual(['x', 'y', 'z']);
	});

	it.each(MARKS)('has the categories of the rows after a change of a %s', async (mark) => {
		const screen = await render(OwnDataTest, { mark, data });
		await screen.rerender({ data: [...data].reverse() });
		expect(await categories()).toEqual(['z', 'y', 'x']);
	});
});
