import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { GridApi } from './index.js';
import type { SideBarState } from './side-bar/index.js';
import Sided from './grid-side-bar-test.svelte';

type Order = { id: number; country: string; status: string; total: number };
type Handle = {
	grid: GridApi<Order>;
	value: SideBarState | undefined;
	set(next: SideBarState): void;
};
const handle = () => (window as unknown as { sided: () => Handle }).sided();
const all = <E extends Element = HTMLElement>(s: string, of: ParentNode = document) => [
	...of.querySelectorAll<E>(s)
];
const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const root = () => document.querySelector<HTMLElement>('[data-grid-side-bar]')!;
const panel = () => root().querySelector<HTMLElement>('.hkg-sb-panel');
const tab = (id: string) => root().querySelector<HTMLElement>(`.hkg-sb-tab[data-panel="${id}"]`)!;
const tabs = () => all('.hkg-sb-tab', root()).map((t) => t.dataset.panel);
const separator = () => root().querySelector<HTMLElement>('[role="separator"]')!;
const button = (name: string, of: ParentNode = document) =>
	all<HTMLElement>('button', of).find(
		(b) => (b.getAttribute('aria-label') ?? clean(b.textContent)) === name
	)!;
const stats = () =>
	all('.hkg-status-item').map(
		(e) => `${e.dataset.stat} ${clean(e.querySelector('dd')!.textContent)}`
	);
const gridWidth = () => document.querySelector<HTMLElement>('[data-grid]')!.getBoundingClientRect();
const active = () => document.activeElement as HTMLElement;

async function mount(props: Record<string, unknown> = {}) {
	const log: SideBarState[] = [];
	const screen = render(Sided, { log, ...props } as never);
	await expect.poll(() => document.querySelector('[role="gridcell"]')).not.toBeNull();
	return { log, screen };
}

// Room for the grid, the panel and the tabs.
beforeEach(() => page.viewport(1100, 700));

describe('the side bar of a grid', () => {
	it('has a tab for each module of the grid and for each panel of the application', async () => {
		await mount();
		expect(tabs()).toEqual(['columns', 'filters', 'groups', 'pivot', 'chart', 'notes']);
		expect(panel()).toBeNull();
		expect(tab('columns').getAttribute('aria-expanded')).toBe('false');
	});

	it('opens and closes a panel, and only the width of the grid changes', async () => {
		const { log } = await mount();
		const before = gridWidth();
		await userEvent.click(tab('notes'));
		await expect.poll(() => panel()?.querySelector('h2')?.textContent).toBe('Notes');
		expect(tab('notes').getAttribute('aria-expanded')).toBe('true');
		expect(tab('notes').getAttribute('aria-controls')).toBe(panel()!.id);
		expect(handle().value).toEqual({ open: 'notes' });
		expect(gridWidth().width).toBeLessThan(before.width - 200);
		expect(gridWidth().height).toBe(before.height);
		expect(gridWidth().top).toBe(before.top);
		await userEvent.click(tab('notes'));
		await expect.poll(panel).toBeNull();
		expect(gridWidth().width).toBe(before.width);
		expect(log).toEqual([{ open: 'notes' }, { open: null }]);
	});

	it('works with the keys: arrows in the tabs, Tab into the panel and Escape to the tab', async () => {
		await mount();
		tab('columns').focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(active()).toBe(tab('filters'));
		await userEvent.keyboard('{End}{Enter}');
		await expect.poll(panel).not.toBeNull();
		expect(active()).toBe(tab('notes'));
		await userEvent.tab();
		expect(panel()!.contains(active())).toBe(true);
		await userEvent.keyboard('{Escape}');
		await expect.poll(panel).toBeNull();
		await expect.poll(active).toBe(tab('notes'));
	});

	it('closes with the button of the panel', async () => {
		await mount({ saved: { open: 'notes' } });
		await expect.poll(panel).not.toBeNull();
		await userEvent.click(button('Close', panel()!));
		await expect.poll(panel).toBeNull();
		await expect.poll(active).toBe(tab('notes'));
	});

	it('changes the width with the keys and with a drag, between its limits', async () => {
		await mount({ saved: { open: 'notes' } });
		await expect.poll(panel).not.toBeNull();
		const now = () => Number(separator().getAttribute('aria-valuenow'));
		expect(now()).toBe(300);
		expect(separator().getAttribute('aria-label')).toBe('Width of the panel');
		separator().focus();
		await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
		expect(now()).toBe(332);
		expect(handle().value).toEqual({ open: 'notes', width: 332 });
		await userEvent.keyboard('{Home}');
		expect(now()).toBe(220);
		await userEvent.keyboard('{End}');
		expect(now()).toBe(Number(separator().getAttribute('aria-valuemax')));
		await userEvent.keyboard('{Home}');
		const at = separator().getBoundingClientRect();
		await userEvent.dragAndDrop(separator(), document.querySelector('[data-grid]')!, {
			sourcePosition: { x: 4, y: 40 },
			targetPosition: { x: at.x - gridWidth().x - 100, y: 40 }
		});
		await expect.poll(now).toBeGreaterThan(280);
		expect(handle().value!.width).toBe(now());
		expect(panel()!.getBoundingClientRect().width).toBe(now());
	});

	it('starts with the saved panel and follows a new value', async () => {
		await mount({ saved: { open: 'groups', width: 260 } });
		await expect.poll(() => panel()?.querySelector('[data-grid-group-panel]')).not.toBeNull();
		expect(panel()!.getBoundingClientRect().width).toBe(260);
		handle().set({ open: 'columns' });
		await expect.poll(() => panel()?.querySelector('h2')?.textContent).toBe('Columns');
	});

	it('shows the chooser, and hides a column with it', async () => {
		await mount();
		await userEvent.click(tab('columns'));
		await expect.poll(() => panel()?.querySelector('[role="checkbox"]')).not.toBeNull();
		const box = () =>
			all('.hkg-column', panel()!)
				.find((e) => clean(e.querySelector('.hkg-column-name')?.textContent) === 'Status')!
				.querySelector<HTMLElement>('[role="checkbox"]')!;
		await userEvent.click(box());
		await expect.poll(() => handle().grid.hiddenColumns).toEqual(['status']);
		expect(box().getAttribute('aria-checked')).toBe('false');
		// A change from outside also shows in the list.
		handle().grid.setHiddenColumns([]);
		await expect.poll(() => box().getAttribute('aria-checked')).toBe('true');
		expect(button('Close', panel()!.querySelector('.hkg-sb-body')!)).toBeUndefined();
	});

	it('shows each column filter and the builder, and clears them all', async () => {
		await mount();
		await userEvent.click(tab('filters'));
		await expect.poll(() => panel()?.querySelector('.hkg-sb-trigger')).not.toBeNull();
		expect(all('.hkg-sb-trigger', panel()!).map((e) => clean(e.textContent))).toEqual([
			'Country',
			'Status',
			'Total',
			'Advanced filter'
		]);
		const trigger = () => all<HTMLElement>('.hkg-sb-trigger', panel()!)[0];
		await userEvent.click(trigger());
		const input = () => panel()!.querySelector<HTMLInputElement>('input')!;
		await expect.poll(input).toBeTruthy();
		await userEvent.fill(input(), 'Chi');
		await expect.poll(() => handle().grid.filtering!.count).toBe(4);
		expect(input()).toBe(active());
		expect(clean(trigger().textContent)).toBe('Country Filtered');
		expect(tab('filters').textContent).toContain('Filtered');
		expect(stats()).toContain('filtered 4');
		await userEvent.click(button('Clear all filters', panel()!));
		await expect.poll(() => handle().grid.filtering!.active).toBe(false);
		await expect.poll(() => input().value).toBe('');
	});

	it('shows a filter that changes outside of the panel', async () => {
		await mount({ saved: { open: 'filters' } });
		await expect.poll(() => panel()?.querySelector('.hkg-sb-trigger')).not.toBeNull();
		await userEvent.click(all<HTMLElement>('.hkg-sb-trigger', panel()!)[0]);
		const input = () => panel()!.querySelector<HTMLInputElement>('input')!;
		await expect.poll(input).toBeTruthy();
		active().blur();
		handle().grid.filtering!.set({ field: 'country', op: 'contains', value: 'Per' });
		await expect.poll(() => input().value).toBe('Per');
	});

	it('groups from its panel', async () => {
		await mount();
		await userEvent.click(tab('groups'));
		await expect.poll(() => panel()?.querySelector('[data-grid-group-add]')).not.toBeNull();
		await userEvent.click(panel()!.querySelector('[data-grid-group-add]')!);
		await userEvent.click(
			all('[role="menuitem"]').find((e) => clean(e.textContent) === 'Country')!
		);
		await expect.poll(() => handle().grid.expansion!.groupBy).toEqual(['country']);
		await userEvent.click(button('Collapse all', panel()!));
		await expect.poll(() => handle().grid.count).toBe(3);
		await userEvent.click(button('Expand all', panel()!));
		await expect.poll(() => handle().grid.count).toBe(15);
	});

	it('loads the pivot and the chart', async () => {
		await mount();
		await userEvent.click(tab('pivot'));
		await expect.poll(() => panel()?.querySelector('[data-grid-pivot-panel]')).not.toBeNull();
		await userEvent.click(tab('chart'));
		await expect.poll(() => panel()?.querySelectorAll('[data-point]').length).toBe(3);
	});

	it('has Spanish texts from the locale of the grid', async () => {
		await mount({ locale: 'es-AR', saved: { open: 'filters' } });
		await expect.poll(() => panel()?.querySelector('h2')?.textContent).toBe('Filtros');
		expect(clean(tab('columns').textContent)).toBe('Columnas');
		expect(root().querySelector('.hkg-sb-strip')!.getAttribute('aria-label')).toBe('Paneles');
		expect(stats()).toEqual(['rows 12']);
		expect(document.querySelector('.hkg-status dt')!.textContent).toBe('Filas');
	});

	it('goes to either side, and mirrors on a right-to-left page', async () => {
		for (const [side, dir, panelFirst] of [
			['right', 'ltr', false],
			['left', 'ltr', true],
			['right', 'rtl', true]
		] as const) {
			const { screen } = await mount({ side, dir, saved: { open: 'notes' } });
			await expect.poll(panel).not.toBeNull();
			const at = panel()!.getBoundingClientRect();
			expect(at.x < gridWidth().x).toBe(panelFirst);
			const strip = root().querySelector('.hkg-sb-strip')!.getBoundingClientRect();
			expect(strip.x < at.x).toBe(panelFirst);
			// The arrow that goes to the grid makes the panel wider.
			separator().focus();
			await userEvent.keyboard(panelFirst ? '{ArrowRight}' : '{ArrowLeft}');
			expect(separator().getAttribute('aria-valuenow')).toBe('316');
			await screen.unmount();
		}
	});

	it('covers the grid in a narrow place, which keeps its width', async () => {
		await mount({ narrow: true });
		const before = gridWidth().width;
		await userEvent.click(tab('notes'));
		await expect.poll(panel).not.toBeNull();
		expect(gridWidth().width).toBe(before);
		expect(getComputedStyle(panel()!).position).toBe('absolute');
	});

	it('has no axe violations with each panel open', async () => {
		await mount();
		for (const id of ['columns', 'filters', 'groups', 'pivot', 'chart', 'notes']) {
			await userEvent.click(tab(id));
			await expect
				.poll(() => panel()?.querySelector('.hkg-sb-body')?.firstElementChild)
				.toBeTruthy();
			expect(await axeViolations(root()), id).toBe('');
		}
	});
});

describe('the status bar of a grid', () => {
	it('counts the rows, the selected rows and the totals of the selected cells', async () => {
		await mount();
		expect(stats()).toEqual(['rows 12']);
		handle().grid.setSelectedKeys([1, 2]);
		await expect.poll(stats).toEqual(['rows 12', 'selected 2']);
		handle().grid.clearSelection();
		handle().grid.ranges!.select([
			{ anchor: { key: 0, column: 'total' }, focus: { key: 2, column: 'total' } }
		]);
		await expect
			.poll(stats)
			.toEqual(['rows 12', 'count 3', 'sum 60', 'average 20', 'min 10', 'max 30']);
		// One cell has no totals.
		handle().grid.ranges!.select([
			{ anchor: { key: 0, column: 'total' }, focus: { key: 0, column: 'total' } }
		]);
		await expect.poll(stats).toEqual(['rows 12']);
	});

	it('keeps its height, has the content of the application and no axe violations', async () => {
		await mount();
		const bar = () => document.querySelector<HTMLElement>('[data-grid-status-bar]')!;
		const height = bar().getBoundingClientRect().height;
		handle().grid.filtering!.set({ field: 'country', op: 'equals', value: 'Chile' });
		await expect.poll(stats).toEqual(['rows 12', 'filtered 4']);
		expect(bar().getBoundingClientRect().height).toBe(height);
		expect(bar().textContent).toContain('Start');
		expect(button('Refresh', bar())).toBeTruthy();
		expect(await axeViolations(bar())).toBe('');
	});
});
