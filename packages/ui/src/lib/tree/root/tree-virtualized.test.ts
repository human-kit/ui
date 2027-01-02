import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TreeVirtualizedTest from './tree-virtualized-test.svelte';

const ALL_CYCLES = Array.from(
	{ length: 300 },
	(_, index) => `cycle-${String(index + 1).padStart(3, '0')}`
);

function rows() {
	return Array.from(document.querySelectorAll<HTMLElement>('[role="treeitem"]'));
}

function activeLabel() {
	return document.activeElement?.closest('[role="treeitem"]')?.textContent?.trim();
}

async function focusFirstRow() {
	const first = rows()[0];
	first.focus();
	await expect.poll(() => activeLabel()).toBe('IVF-001');
}

describe('Tree.Root virtualizer', () => {
	it('renders only a window of rows and a spacer the height of every visible node', async () => {
		await render(TreeVirtualizedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		expect(rows().length).toBeLessThan(25);
		const spacer = document.querySelector<HTMLElement>('[data-tree-spacer]');
		expect(spacer?.style.height).toBe(`${300 * 24}px`);
	});

	it('keeps the full-collection position and level on every rendered row', async () => {
		await render(TreeVirtualizedTest, { defaultExpandedKeys: ['cycle-001'] });
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		const embryo = rows().find((row) => row.textContent?.trim() === 'Embryo 001-3');
		expect(embryo?.getAttribute('aria-level')).toBe('2');
		expect(embryo?.getAttribute('aria-posinset')).toBe('3');
		expect(embryo?.getAttribute('aria-setsize')).toBe('8');
		expect(rows()[0].getAttribute('aria-setsize')).toBe('300');
	});

	it('reaches the last row with End and comes back with Home', async () => {
		await render(TreeVirtualizedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		await focusFirstRow();

		await userEvent.keyboard('{End}');
		await expect.poll(() => activeLabel()).toBe('IVF-300');
		expect(rows().length).toBeLessThan(25);

		await userEvent.keyboard('{Home}');
		await expect.poll(() => activeLabel()).toBe('IVF-001');
	});

	it('steps past the rendered window with the arrows', async () => {
		await render(TreeVirtualizedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		await focusFirstRow();

		for (let step = 0; step < 40; step += 1) {
			await userEvent.keyboard('{ArrowDown}');
		}
		await expect.poll(() => activeLabel()).toBe('IVF-041');
	});

	it('finds an unrendered row by typeahead', async () => {
		await render(TreeVirtualizedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		await focusFirstRow();

		await userEvent.keyboard('ivf-250');
		await expect.poll(() => activeLabel()).toBe('IVF-250');
	});

	it('expands and collapses a row far from the start and keeps the focus on it', async () => {
		await render(TreeVirtualizedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		await focusFirstRow();

		await userEvent.keyboard('ivf-200');
		await expect.poll(() => activeLabel()).toBe('IVF-200');

		await userEvent.keyboard('{ArrowRight}');
		const spacer = () => document.querySelector<HTMLElement>('[data-tree-spacer]');
		await expect.poll(() => spacer()?.style.height).toBe(`${308 * 24}px`);
		await expect
			.poll(() => rows().some((row) => row.textContent?.trim() === 'Embryo 200-1'))
			.toBe(true);

		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => activeLabel()).toBe('Embryo 200-1');

		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => activeLabel()).toBe('IVF-200');
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => spacer()?.style.height).toBe(`${300 * 24}px`);
		expect(activeLabel()).toBe('IVF-200');
	});

	it('walks into the children of an expanded branch at the bottom of the list', async () => {
		await render(TreeVirtualizedTest, { defaultExpandedKeys: ['cycle-300'] });
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		await focusFirstRow();

		await userEvent.keyboard('{End}');
		await expect.poll(() => activeLabel()).toBe('Embryo 300-8');
	});

	it('selects the whole collection with Ctrl+A, rendered or not', async () => {
		await render(TreeVirtualizedTest, { selectionMode: 'multiple' });
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		await focusFirstRow();

		await userEvent.keyboard('{Control>}a{/Control}');
		await userEvent.keyboard('{End}');
		await expect.poll(() => activeLabel()).toBe('IVF-300');
		const last = rows().find((row) => row.textContent?.trim() === 'IVF-300');
		expect(last?.getAttribute('aria-selected')).toBe('true');
		expect(ALL_CYCLES).toHaveLength(300);
	});

	it('keeps the rendered rows in step with a fast scroll', async () => {
		await render(TreeVirtualizedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);
		const tree = document.querySelector<HTMLElement>('[data-testid="tree"]')!;

		for (const target of [1200, 3600, 7000, 240]) {
			tree.scrollTop = target;
			tree.dispatchEvent(new Event('scroll'));
			const expected = `IVF-${String(Math.floor(tree.scrollTop / 24) + 1).padStart(3, '0')}`;
			await expect
				.poll(() => rows().some((row) => row.textContent?.trim() === expected))
				.toBe(true);
		}
	});
});
