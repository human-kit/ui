import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Kinds from './grid-reuse-kinds-test.svelte';
import Test from './grid-reuse-test.svelte';
import { createGrid } from './index.js';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const grid = () => document.querySelector<HTMLElement>('.hkg')!;
const values = () => [...document.querySelectorAll<HTMLElement>('[data-value]')];
const cell = (row: number, column: string) =>
	document.querySelector<HTMLElement>(
		`[role=row][data-key="${row}"] [data-column="${column}"] [data-value]`
	);

describe('Grid content that moves to other columns', () => {
	it('is updated and not made again after a jump to the side', async () => {
		render(Test);
		await pause(50);
		const before = new Set(values());
		grid().scrollLeft = 4000;
		await expect.poll(() => cell(0, 'c41')?.textContent).toBe('Line 0 c41');
		const now = values().filter((d) => d.isConnected);
		const kept = now.filter((d) => before.has(d)).length;
		expect(kept / now.length).toBeGreaterThan(0.8);
		for (const d of now) {
			const at = d.closest('[data-column]')!.getAttribute('data-column')!;
			expect(d.textContent).toMatch(new RegExp(` ${at}$`));
			expect(d.hasAttribute('data-badge')).toBe(Number(at.slice(1)) % 2 === 1);
		}
	});

	it('goes first to a column of the same type', async () => {
		render(Test);
		await pause(50);
		const badges = new Set(values().filter((d) => d.hasAttribute('data-badge')));
		grid().scrollLeft = 4000;
		await expect.poll(() => cell(0, 'c41')).not.toBeNull();
		await pause(200);
		const changed = values().filter((d) => badges.has(d) && !d.hasAttribute('data-badge'));
		expect(changed.length).toBeLessThan(values().length * 0.1);
	});

	it('puts each cell below its header after a jump in the two directions', async () => {
		render(Test);
		await pause(50);
		grid().scrollLeft = 3000;
		grid().scrollTop = 4000;
		await pause(250);
		const header = document.querySelector<HTMLElement>('[role=columnheader][data-column="c32"]')!;
		const cells = [...document.querySelectorAll<HTMLElement>('[role=gridcell][data-column="c32"]')];
		expect(cells.length).toBeGreaterThan(5);
		for (const d of cells)
			expect(d.getBoundingClientRect().left).toBeCloseTo(header.getBoundingClientRect().left, 0);
	});
});

describe('Grid with new items', () => {
	it('draws the changed row and touches no other content', async () => {
		const { component } = render(Test);
		await pause(50);
		const touched = new Set<string>();
		const observer = new MutationObserver((list) => {
			for (const { target } of list) {
				const at = (target instanceof Element ? target : target.parentElement)?.closest(
					'[role=gridcell]'
				);
				if (at) touched.add(at.closest('[role=row]')!.getAttribute('data-key')!);
			}
		});
		observer.observe(grid(), { subtree: true, childList: true, characterData: true });
		component.rename(2, 'Pear');
		await expect.poll(() => cell(2, 'c0')?.textContent).toBe('Pear c0');
		await pause(200);
		observer.disconnect();
		expect([...touched]).toEqual(['2']);
	});
});

describe('Grid pointer', () => {
	it('finds the row that came below a pointer that did not move, when the scroll stops', async () => {
		const seen: (number | undefined)[] = [];
		render(Test, { onhover: (id: number | undefined) => seen.push(id) });
		await pause(50);
		const first = cell(1, 'c0')!;
		const box = first.getBoundingClientRect();
		const at = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
		// The real pointer: the one that another test left over the grid would say its own row.
		await userEvent.hover(first);
		grid().scrollTop = 3000;
		await pause(300);
		const below = document.elementFromPoint(at.clientX, at.clientY)!.closest('[role=row]')!;
		expect(seen).toContain(Number(below.getAttribute('data-key')));
	});

	it('reads no row once it is destroyed, even when it was still filling itself', async () => {
		let reads = 0;
		const host = document.createElement('div');
		host.style.cssText = 'height:200px;width:400px';
		document.body.append(host);
		const made = createGrid(host, {
			data: Array.from({ length: 200 }, (_, id) => ({ id })),
			columns: [
				{
					id: 'id',
					header: 'Id',
					accessor: (row: { id: number }) => {
						reads++;
						return row.id;
					}
				}
			],
			rowHeight: 32
		});
		// In the middle of its first steps.
		await pause(200);
		made.destroy();
		reads = 0;
		await pause(500);
		host.remove();
		expect(reads).toBe(0);
	});

	it('asks nothing of the page once the grid is out of it', async () => {
		const errors: unknown[] = [];
		const hear = (event: ErrorEvent) => {
			event.preventDefault();
			errors.push(event.message);
		};
		window.addEventListener('error', hear);
		render(Test, { onhover: () => {} });
		await pause(50);
		cell(1, 'c0')!.dispatchEvent(
			new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
		);
		const root = grid();
		const place = root.parentElement!;
		root.scrollTop = 3000;
		await pause(30);
		root.remove();
		await pause(200);
		place.append(root);
		window.removeEventListener('error', hear);
		expect(errors).toEqual([]);
	});
});

describe('Grid with rows of two kinds', () => {
	it('gives a row that comes back its own node, also a row across the columns', async () => {
		render(Kinds);
		await pause(50);
		const group = document.querySelector('[data-section-row]')!;
		const label = group.querySelector('[data-label]')!;
		const row = document.querySelector('[role=row][data-key="1"]')!;
		grid().scrollTop = 2000;
		await pause(200);
		expect(label.isConnected).toBe(false);
		grid().scrollTop = 0;
		await pause(200);
		expect(document.querySelector('[role=row][data-key="1"]')).toBe(row);
		expect(document.querySelector('[data-section-row]')).toBe(group);
		expect(group.querySelector('[data-label]')).toBe(label);
		expect(label.textContent).toBe('Group 0');
	});

	it('puts the cells of a row that waited where the columns are now', async () => {
		render(Kinds);
		await pause(50);
		grid().scrollTop = 2000;
		await pause(200);
		grid().scrollLeft = 1500;
		await pause(200);
		grid().scrollTop = 0;
		await pause(250);
		const headers = [...document.querySelectorAll<HTMLElement>('[role=columnheader]')];
		const cells = [...document.querySelectorAll<HTMLElement>('[role=row][data-key="1"] > *')];
		expect(cells.map((d) => d.dataset.column)).toEqual(headers.map((d) => d.dataset.column));
		cells.forEach((d, i) =>
			expect(d.getBoundingClientRect().left).toBeCloseTo(headers[i].getBoundingClientRect().left, 0)
		);
	});
});

describe('Grid with a class from a function', () => {
	it('writes only the words that change', async () => {
		render(Kinds);
		await pause(50);
		const one = document.querySelector('[role=row][data-key="1"] [data-column="c0"]')!;
		const two = document.querySelector('[role=row][data-key="2"] [data-column="c0"]')!;
		expect(one.className).toBe('hkg-c shared odd');
		expect(two.className).toBe('hkg-c shared even');
		grid().scrollTop = 1500;
		await pause(250);
		for (const d of document.querySelectorAll('[data-grid-body] [data-column="c0"]')) {
			const key = Number(d.closest('[role=row]')!.getAttribute('data-key'));
			expect([...d.classList].sort()).toEqual(['hkg-c', key % 2 ? 'odd' : 'even', 'shared'].sort());
		}
	});
});

describe('Grid order of the nodes', () => {
	/** The nodes that a scroll put in another place of the DOM. */
	async function moves(scroll: () => void) {
		const seen = new Set<Node>();
		const observer = new MutationObserver((list) =>
			list.forEach(({ target, addedNodes }) => {
				if (target instanceof Element && target.matches('[data-grid-body], [role=row]'))
					addedNodes.forEach((node) => seen.add(node));
			})
		);
		observer.observe(grid(), { subtree: true, childList: true });
		scroll();
		await pause(60);
		observer.disconnect();
		return [...seen].filter((node) => node instanceof Element);
	}
	const inOrder = (nodes: Iterable<Element>, name: string) => {
		const all = [...nodes].map((d) => Number(d.getAttribute(name)));
		expect(all).toEqual([...all].sort((a, b) => a - b));
	};

	it('moves only the rows that come in, to the bottom and to the top', async () => {
		render(Test);
		await pause(50);
		grid().scrollTop = 3000;
		await pause(250);
		for (const step of [40, 40, -40, -40, -40]) {
			const moved = await moves(() => (grid().scrollTop += step));
			expect(moved.length).toBeLessThanOrEqual(3);
		}
		// The order is for a screen reader and for `Tab`: it comes when the scroll stops.
		await pause(250);
		{
			inOrder(document.querySelectorAll('[data-grid-body] > [role=row]'), 'aria-rowindex');
		}
	});

	it('moves only the cells that come in, to the two sides', async () => {
		render(Test);
		await pause(50);
		grid().scrollLeft = 3000;
		await pause(250);
		const rows = document.querySelectorAll('[role=row]').length;
		for (const step of [100, 100, -100, -100, -100]) {
			const moved = await moves(() => (grid().scrollLeft += step));
			expect(moved.length).toBeLessThanOrEqual(rows * 2);
		}
		await pause(250);
		{
			for (const row of document.querySelectorAll('[role=row]'))
				inOrder(row.children, 'aria-colindex');
		}
	});

	it('leaves every row and cell where it is while a scroll goes on', async () => {
		render(Test);
		await pause(50);
		grid().scrollTop = 3000;
		await pause(250);
		const moved = await moves(() => (grid().scrollTop -= 40));
		expect(moved).toEqual([]);
	});

	it('keeps the focus on its row when the order comes back', async () => {
		render(Test);
		await pause(50);
		const cellOf = () =>
			document.querySelector<HTMLElement>('[role=row][data-key="3"] [tabindex]')!;
		cellOf().focus();
		const focused = document.activeElement;
		grid().scrollTop = 2000;
		await pause(300);
		grid().scrollTop = 100;
		await pause(300);
		expect(document.activeElement).toBe(focused);
		inOrder(document.querySelectorAll('[data-grid-body] > [role=row]'), 'aria-rowindex');
	});
});
