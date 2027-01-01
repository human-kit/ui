import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SelectionTest, { type Row } from './selection-test.svelte';
import SpreadTest from './spread-test.svelte';

const data: Row[] = [
	{ k: 'a', v: 1 },
	{ k: 'b', v: 2 },
	{ k: 'c', v: 3 }
];
const reversed = [...data].reverse();
const points = () => [...document.querySelectorAll<SVGElement>('[data-point]')];
/** The points that show the selection, as indexes. */
const shown = () => points().flatMap((p, i) => (p.dataset.selected ? [i] : []));
/** The bound value: the key, the index, x, y, and the name of the row. */
const value = () => document.querySelector('[data-testid="selected"]')!.textContent;

async function select(index: number) {
	points()[index].focus();
	await userEvent.keyboard('{Enter}');
}

describe('Chart.Root: the selection after an update of the data', () => {
	it('goes to the row at the same index without a key', async () => {
		const { rerender } = await render(SelectionTest, { data });
		await select(0);
		expect(value()).toBe('0,0,0,1,a');
		await rerender({ data: reversed });
		await tick();
		expect(shown()).toEqual([0]);
		expect(value()).toBe('0,0,0,3,c');
	});

	it('goes with the row, and has its new values, with a key', async () => {
		const { rerender } = await render(SelectionTest, { data, keyed: true });
		await select(0);
		await rerender({ data: reversed.map((row) => ({ ...row, v: row.v! * 10 })) });
		await tick();
		expect(shown()).toEqual([2]);
		expect(value()).toBe('a,2,2,10,a');
	});

	it.each([
		['the row goes away', data.slice(1)],
		['the row has no value', [{ k: 'a', v: null }, ...data.slice(1)]]
	])('is empty when %s', async (_, next) => {
		const { rerender } = await render(SelectionTest, { data, keyed: true });
		await select(0);
		await rerender({ data: next });
		await tick();
		expect(value()).toBe('');
		expect(document.querySelectorAll('[data-selected], [aria-current]')).toHaveLength(0);
	});

	it('is empty without a key when the index goes away', async () => {
		const { rerender } = await render(SelectionTest, { data });
		await select(2);
		await rerender({ data: data.slice(0, 2) });
		await tick();
		expect(value()).toBe('');
	});

	it('stays while the chart has no rows, as during a reload', async () => {
		const { rerender } = await render(SelectionTest, { data, keyed: true });
		await select(1);
		await rerender({ data: [] });
		await tick();
		expect(value()).toBe('b,1,1,2,b');
		await rerender({ data });
		await tick();
		expect(shown()).toEqual([1]);
		expect(value()).toBe('b,1,1,2,b');
	});

	it('does not write a value that is the same', async () => {
		const onwrite = vi.fn();
		const { rerender } = await render(SelectionTest, { data, keyed: true, onwrite });
		await select(1);
		expect(onwrite).toHaveBeenCalledOnce();
		await rerender({ data: data.map((row) => ({ ...row })) });
		await tick();
		expect(onwrite).toHaveBeenCalledOnce();
	});

	it('does not run in a circle when the rows come from the selection', async () => {
		const { rerender } = await render(SelectionTest, { data, linked: true });
		await select(0);
		expect(value()).toBe('0,0,0,1,a');
		await rerender({ data: reversed });
		await tick();
		expect(value()).toBe('0,0,0,3,c');
	});

	it('keeps the point of the second mark when two marks have one series name', async () => {
		await render(SelectionTest, { data, second: data.map((row) => ({ ...row, v: row.v! + 5 })) });
		await select(4);
		await tick();
		expect(value()).toBe('1,1,1,7,b');
	});
});

describe('Chart.Root: the selection when the props come from a spread', () => {
	const names = () => points().flatMap((p) => (p.dataset.selected ? [p.ariaLabel] : []));

	it('stays when a different prop of the object changes', async () => {
		const { rerender } = await render(SpreadTest, { more: { selected: null, class: 'one' } });
		await select(1);
		await rerender({ more: { selected: null, class: 'two' } });
		await tick();
		expect(names()).toEqual(['1, 2']);
	});

	it('goes with its row when the data of the object change', async () => {
		const { rerender } = await render(SpreadTest, { more: { selected: null, data } });
		await select(0);
		await rerender({ more: { selected: null, data: reversed } });
		await tick();
		expect(names()).toEqual(['2, 1']);
		await rerender({ more: { selected: null, data: data.slice(1) } });
		await tick();
		expect(names()).toEqual([]);
	});

	it('is the one of the parent when the parent gives a different one', async () => {
		const point = (key: string, index: number) => ({
			...{ key, index, series: '', x: index, y: index + 1 },
			datum: data[index]
		});
		const { rerender } = await render(SpreadTest, { more: { selected: point('a', 0) } });
		await select(1);
		expect(names()).toEqual(['1, 2']);
		await rerender({ more: { selected: point('c', 2) } });
		await tick();
		expect(names()).toEqual(['2, 3']);
	});
});
