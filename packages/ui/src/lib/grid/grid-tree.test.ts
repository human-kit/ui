import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { GridApi } from './index.js';
import Trees from './grid-tree-test.svelte';

type Row = { id: string; name: string; size: number; parent: string | null };
type Handle = { grid: GridApi<Row>; items: Row[]; setItems(rows: Row[]): void };
const handle = () => (window as unknown as { treed: () => Handle }).treed();
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const settle = async () => {
	await wait();
	await frame();
};
const all = <E extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<E>(s)];
const rows = () =>
	all('[data-grid-body] [role="row"]').sort(
		(a, b) => Number(a.ariaRowIndex) - Number(b.ariaRowIndex)
	);
const row = (key: string) =>
	document.querySelector<HTMLElement>(`[data-grid-body] [role="row"][data-key="${key}"]`)!;
const cell = (key: string, column: string) =>
	row(key).querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const names = () =>
	rows().map((r) => r.querySelector('[data-column="name"]')?.textContent ?? r.textContent);
const toggle = (key: string) => row(key).querySelector<HTMLElement>('.hkg-tg')!;
const box = (key: string) => row(key).querySelector<HTMLElement>('[role="checkbox"]')!;
const focused = () => document.activeElement as HTMLElement;
const press = (keys: string) => userEvent.keyboard(keys);
const said = () => document.querySelector('[role="status"]')!.textContent;

async function mount(props: Record<string, unknown> = {}) {
	const log: unknown[] = [];
	const screen = render(Trees, { log, ...props } as never);
	await settle();
	return { log, screen };
}
/** A load that the test ends. */
function deferred() {
	const pending: { resolve(rows: Row[]): void; reject(e: Error): void }[] = [];
	const load = () => new Promise<Row[]>((resolve, reject) => pending.push({ resolve, reject }));
	return { pending, load };
}

describe('Grid tree: sources', () => {
	for (const source of ['parents', 'children'] as const)
		it(`shows the rows from ${source}, with levels and totals`, async () => {
			await mount({ source });
			expect(document.querySelector('.hkg')!.getAttribute('role')).toBe('treegrid');
			expect(names()).toEqual(['src', 'lib', 'grid.ts', 'tree.ts', 'app.ts', 'readme.md']);
			expect(rows().map((r) => r.getAttribute('aria-level'))).toEqual([
				'1',
				'2',
				'3',
				'3',
				'2',
				'1'
			]);
			expect(row('lib').getAttribute('aria-setsize')).toBe('2');
			expect(cell('src', 'size').textContent).toBe('210');
			expect(cell('lib', 'size').textContent).toBe('200');
			expect(row('a').hasAttribute('aria-expanded')).toBe(false);
			expect(await axeViolations()).toBe('');
		});

	it('makes a row for each level of a path that has no row', async () => {
		await mount({ source: 'paths' });
		expect(names()).toEqual(['src', 'lib', 'src/lib/grid.ts', 'src/lib/tree.ts', 'src/app.ts']);
		expect(rows()[0].querySelector('[data-column="size"]')!.textContent).toBe('210');
		expect(await axeViolations()).toBe('');
	});

	it('loads rows when a row opens, shows the failure and tries again', async () => {
		const { pending, load } = deferred();
		await mount({ source: 'lazy', lazy: load, closed: true });
		expect(row('s1').getAttribute('aria-expanded')).toBe('false');
		await userEvent.click(toggle('s1'));
		await settle();
		expect(rows()[1].textContent).toBe('Loading…');
		expect(rows()[1].getAttribute('aria-busy')).toBe('true');
		expect(focused()).toBe(cell('s1', 'name'));
		pending[0].reject(new Error('no'));
		await settle();
		expect(rows()[1].textContent).toContain('Could not load the rows');
		expect(said()).toBe('Could not load the rows');
		expect(await axeViolations()).toBe('');
		await press('{ArrowDown}{Enter}');
		await settle();
		expect(pending.length).toBe(2);
		pending[1].resolve([{ id: 's1.a', name: 'Child', size: 3, parent: 's1' }]);
		await settle();
		expect(names()).toEqual(['One', 'Child', 'Two']);
		// The rows are kept: a second open does not load them again.
		await userEvent.click(toggle('s1'));
		await userEvent.click(toggle('s1'));
		await settle();
		expect(pending.length).toBe(2);
		handle().grid.expansion!.setChildren('s1', undefined);
		await settle();
		expect(pending.length).toBe(2);
		expect(names()).toContain('One');
	});
});

describe('Grid tree: interaction', () => {
	it('opens, closes and goes to the parent with the arrows', async () => {
		await mount();
		handle().grid.focusRow('a', 'name' as never);
		await settle();
		// A cell without an expander moves as in each grid.
		await press('{ArrowLeft}{ArrowLeft}');
		expect(focused()).toBe(row('a'));
		await press('{ArrowLeft}');
		expect(focused()).toBe(row('lib'));
		await press('{ArrowLeft}');
		await settle();
		expect(row('lib').getAttribute('aria-expanded')).toBe('false');
		expect(row('a')).toBeNull();
		await press('{ArrowLeft}');
		expect(focused()).toBe(row('src'));
		await press('{ArrowDown}{ArrowRight}');
		await settle();
		expect(row('lib').getAttribute('aria-expanded')).toBe('true');
		expect(focused()).toBe(row('lib'));
	});

	it('selects a row with all the rows below it', async () => {
		await mount({ closed: true });
		await userEvent.click(box('src'));
		await settle();
		expect([...handle().grid.selection].sort()).toEqual(['a', 'b', 'c', 'lib', 'src']);
		handle().grid.expansion!.expandAll();
		await settle();
		await userEvent.click(box('a'));
		await settle();
		expect(box('lib').getAttribute('aria-checked')).toBe('mixed');
		expect(box('src').getAttribute('aria-checked')).toBe('mixed');
	});

	it('sorts the rows of the same parent', async () => {
		await mount();
		handle().grid.setSort({ column: 'name', direction: 'ascending' });
		await settle();
		expect(names()).toEqual(['readme.md', 'src', 'app.ts', 'lib', 'grid.ts', 'tree.ts']);
		// A column with totals sorts the parents by their totals.
		handle().grid.setSort({ column: 'size', direction: 'descending' });
		await settle();
		expect(names()).toEqual(['src', 'lib', 'grid.ts', 'tree.ts', 'app.ts', 'readme.md']);
	});

	it('keeps the parents of the rows that pass the filter', async () => {
		await mount();
		handle().grid.setFilter((r) => r.name === 'tree.ts');
		await settle();
		expect(names()).toEqual(['src', 'lib', 'tree.ts']);
		expect(cell('src', 'size').textContent).toBe('80');
		handle().grid.setFilter(null);
		await settle();
		expect(rows().length).toBe(6);
	});

	it('moves a row to its new parent after an edit, with the focus', async () => {
		const { log } = await mount();
		handle().grid.focusRow('a', 'parent' as never);
		await settle();
		await press('{F2}');
		await settle();
		await userEvent.fill(
			document.querySelector<HTMLInputElement>('[data-grid-editor] input')!,
			'src'
		);
		await press('{Tab}');
		await settle();
		expect(log.length).toBe(1);
		expect(row('a').getAttribute('aria-level')).toBe('2');
		expect(cell('lib', 'size').textContent).toBe('80');
		expect(row('a').contains(focused())).toBe(true);
	});

	it('opens a closed row when the focus goes to a row below it', async () => {
		await mount({ closed: true });
		expect(rows().length).toBe(2);
		expect(handle().grid.focusRow('b')).toBe(true);
		await settle();
		expect(focused().closest('[role="row"]')).toBe(row('b'));
	});
});
