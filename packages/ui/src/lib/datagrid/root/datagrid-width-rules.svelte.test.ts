import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands } from 'vitest/browser';

import DataGridWidthRules from './datagrid-width-rules-test.svelte';

const FIXTURE = 'src/lib/datagrid/root/datagrid-width-rules-test.svelte';

const frame = () =>
	new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

function widths(root: ParentNode) {
	const out: Record<string, number> = {};
	for (const h of root.querySelectorAll<HTMLElement>('[data-h]')) {
		out[h.dataset.h!] = Math.round(h.getBoundingClientRect().width);
	}
	for (const c of root.querySelectorAll<HTMLElement>('[data-c]')) {
		out[`cell-${c.dataset.c}`] = Math.round(c.getBoundingClientRect().width);
	}
	return out;
}

// Counts every rewrite of the style element's text, however it is made.
function watchText(style: HTMLStyleElement) {
	let writes = 0;
	const observer = new MutationObserver((records) => (writes += records.length));
	observer.observe(style, { childList: true, characterData: true, subtree: true });
	return {
		take() {
			writes += observer.takeRecords().length;
			const n = writes;
			writes = 0;
			return n;
		}
	};
}

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

function drag(resizer: Element, from: number, to: number) {
	const pointer = { bubbles: true, pointerId: 41, pointerType: 'mouse', isPrimary: true };
	resizer.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, button: 0, clientX: from }));
	return {
		move: (x: number) =>
			window.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: x })),
		up: () => window.dispatchEvent(new PointerEvent('pointerup', { ...pointer, clientX: to }))
	};
}

function styleRules(style: HTMLStyleElement) {
	return [...style.sheet!.cssRules].filter(
		(rule): rule is CSSStyleRule => rule instanceof CSSStyleRule
	);
}

describe('DataGrid.Root column width rules', () => {
	it('edits only the dragged column rule during a drag, without rewriting the style text', async () => {
		const screen = await render(DataGridWidthRules);
		await frame();
		const root = screen.container;
		const style = root.querySelector<HTMLStyleElement>('[role="grid"] > style')!;
		const rules = styleRules(style);
		const before = rules.map((r) => r.style.cssText);
		const watch = watchText(style);
		watch.take();

		const resizer = root.querySelector('[data-testid="resizer-a"]')!;
		const x = Math.round(resizer.getBoundingClientRect().left + 4);
		const d = drag(resizer, x, x + 60);
		for (const dx of [10, 20, 30, 40, 50, 60]) {
			d.move(x + dx);
			await frame();
		}
		d.up();
		await frame();

		expect(watch.take()).toBe(0);
		// The rule objects are the same ones, and only the dragged column's changed.
		const after = styleRules(style).map((r) => r.style.cssText);
		expect(styleRules(style)[0]).toBe(rules[0]);
		expect(after[0]).not.toBe(before[0]);
		expect(after[1]).toBe(before[1]);
		expect(after[2]).toBe(before[2]);
		const measured = widths(root);
		expect(measured.a).toBe(160);
		expect(measured['cell-a']).toBe(160);
		expect(measured.b).toBe(120);
	});

	it('applies widths set from outside, hiding, showing and reordering', async () => {
		let order = ['a', 'b', 'c'];
		let hidden: string[] = [];
		const map = new Map<string, number>([
			['a', 100],
			['b', 120],
			['c', 140]
		]);
		const screen = await render(DataGridWidthRules, { order, hidden, widths: map });
		await frame();
		const root = screen.container;
		expect(widths(root)).toMatchObject({ a: 100, b: 120, c: 140, 'cell-c': 140 });

		await screen.rerender({ widths: new Map([...map, ['b', 200]]) });
		await frame();
		expect(widths(root)).toMatchObject({ a: 100, b: 200, c: 140, 'cell-b': 200 });

		hidden = ['a'];
		await screen.rerender({ hidden });
		await frame();
		expect(widths(root)).toMatchObject({ b: 200, c: 140 });
		expect(root.querySelector('[data-h="a"]')?.getBoundingClientRect().width ?? 0).toBe(0);

		await screen.rerender({
			hidden: [],
			widths: new Map([
				['a', 90],
				['b', 200],
				['c', 140]
			])
		});
		await frame();
		expect(widths(root)).toMatchObject({ a: 90, b: 200, c: 140 });

		order = ['c', 'a', 'b'];
		await screen.rerender({ order });
		await frame();
		const headers = [...root.querySelectorAll<HTMLElement>('[data-h]')];
		expect(headers.map((h) => h.dataset.h)).toEqual(['c', 'a', 'b']);
		expect(widths(root)).toMatchObject({ a: 90, b: 200, c: 140, 'cell-c': 140, 'cell-a': 90 });

		// After a layout change the next width change still reaches the new rules.
		await screen.rerender({
			widths: new Map([
				['a', 90],
				['b', 210],
				['c', 150]
			])
		});
		await frame();
		expect(widths(root)).toMatchObject({ a: 90, b: 210, c: 150, 'cell-b': 210 });
	});

	it('serves the rules as text and keeps the widths through hydration and a later change', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE);
		document.body.append(target);
		const served = widths(target);
		expect(served).toMatchObject({ a: 100, b: 120, c: 140 });

		app = hydrate(DataGridWidthRules, { target });
		flushSync();
		await frame();
		expect(widths(target)).toEqual(served);

		const style = target.querySelector<HTMLStyleElement>('[role="grid"] > style')!;
		const resizer = target.querySelector('[data-testid="resizer-b"]')!;
		const x = Math.round(resizer.getBoundingClientRect().left + 4);
		const d = drag(resizer, x, x + 30);
		d.move(x + 30);
		await frame();
		d.up();
		await frame();
		expect(widths(target)).toMatchObject({ a: 100, b: 150, c: 140, 'cell-b': 150 });
		expect(styleRules(style).length).toBe(3);
	});

	it('claims touch gestures on the resizer only for coarse pointers, not inline', async () => {
		const screen = await render(DataGridWidthRules);
		await frame();
		const root = screen.container;
		const resizer = root.querySelector<HTMLElement>('[data-testid="resizer-a"]')!;
		expect(resizer.style.touchAction).toBe('');
		const style = root.querySelector<HTMLStyleElement>('[role="grid"] > style')!;
		const media = [...style.sheet!.cssRules].find(
			(rule): rule is CSSMediaRule => rule instanceof CSSMediaRule
		);
		expect(media?.conditionText).toBe('(any-pointer: coarse)');
		const inner = media?.cssRules[0] as CSSStyleRule | undefined;
		expect(inner?.selectorText).toBe('[data-datagrid-column-resizer]');
		expect(inner?.style.touchAction).toBe('none');
	});

	it('gives the resizer 24 px of width for a coarse pointer, over its inline width', async () => {
		const screen = await render(DataGridWidthRules);
		await frame();
		const root = screen.container;
		const resizer = root.querySelector<HTMLElement>('[data-testid="resizer-a"]')!;
		// A mouse keeps the grip of 0.75rem.
		expect(resizer.style.width).toBe('0.75rem');
		const style = root.querySelector<HTMLStyleElement>('[role="grid"] > style')!;
		const media = [...style.sheet!.cssRules].find(
			(rule): rule is CSSMediaRule => rule instanceof CSSMediaRule
		);
		const inner = media?.cssRules[0] as CSSStyleRule | undefined;
		expect(inner?.style.getPropertyValue('width')).toBe('1.5rem');
		// An inline style wins over a rule, unless the rule is important.
		expect(inner?.style.getPropertyPriority('width')).toBe('important');
	});

	it('keeps two tables independent', async () => {
		const first = await render(DataGridWidthRules);
		const second = await render(DataGridWidthRules, {
			widths: new Map([
				['a', 80],
				['b', 90],
				['c', 100]
			])
		});
		await frame();
		const grids = document.querySelectorAll<HTMLElement>('[role="grid"]');
		expect(grids.length).toBe(2);
		const resizer = grids[0].querySelector('[data-testid="resizer-a"]')!;
		const x = Math.round(resizer.getBoundingClientRect().left + 4);
		const d = drag(resizer, x, x + 40);
		d.move(x + 40);
		await frame();
		d.up();
		await frame();
		expect(widths(grids[0])).toMatchObject({ a: 140 });
		expect(widths(grids[1])).toMatchObject({ a: 80, b: 90, c: 100 });
		void first;
		void second;
	});
});
