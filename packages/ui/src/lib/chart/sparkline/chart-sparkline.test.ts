import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import Parity from './chart-sparkline-test.svelte';
import { Sparkline, sparklineCell, sparklineCellFor } from './index.js';

const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await wait();
	await frame();
};
const one = <E extends Element = SVGSVGElement>(s: string) => document.querySelector<E>(s)!;
const all = <E extends Element = SVGSVGElement>(s: string) => [...document.querySelectorAll<E>(s)];
const svg = () => one('svg[data-sparkline]');
const tooltip = () => {
	const tip = document.querySelector<HTMLElement>('[data-sparkline-tooltip]');
	if (!tip || !tip.matches(':popover-open')) return null;
	const key = tip.querySelector('[data-tooltip-key]')!;
	const value = tip.querySelector('[data-tooltip-value]')!;
	return [key, value]
		.filter((part) => !(part as HTMLElement).hidden)
		.map((part) => part.textContent)
		.join(': ');
};

/** Watches for new or removed nodes below `root`. */
function nodes(root: Node) {
	const changed: string[] = [];
	const observer = new MutationObserver((records) => {
		for (const record of records)
			for (const node of [...record.addedNodes, ...record.removedNodes])
				changed.push(node.nodeName);
	});
	observer.observe(root, { childList: true, subtree: true });
	return () => {
		observer.takeRecords().forEach((r) => r.addedNodes.forEach((n) => changed.push(n.nodeName)));
		observer.disconnect();
		return changed;
	};
}

const cleanups: (() => void)[] = [];
afterEach(() => {
	for (const cleanup of cleanups.splice(0)) cleanup();
	document.body.removeAttribute('dir');
});

function host(style = 'width:200px;height:40px') {
	const element = document.createElement('div');
	element.style.cssText = style;
	document.body.append(element);
	cleanups.push(() => element.remove());
	return element;
}

/** Mounts the renderer as the grid does. */
function mountCell(value: unknown, options?: Parameters<typeof sparklineCell>[0]) {
	const element = host();
	const cell = sparklineCell(options)(element, { value });
	cleanups.push(() => cell.destroy());
	return { element, cell };
}

describe('Sparkline component', () => {
	it('is an image with a summary as its name', async () => {
		render(Sparkline<number>, { values: [3, 1, 9], name: 'Sales' });
		expect(svg().getAttribute('role')).toBe('img');
		expect(svg().getAttribute('aria-label')).toBe(
			'Sales: First 3, last 9, minimum 1, maximum 9, trend up'
		);
		expect(await axeViolations()).toBe('');
	});

	it('formats the values, and gives Spanish texts for a Spanish locale', () => {
		render(Sparkline<number>, {
			values: [1000.5, 2000],
			locale: 'es-AR',
			yFormat: { maximumFractionDigits: 1, useGrouping: true }
		});
		expect(svg().getAttribute('aria-label')).toBe(
			'Primero 1.000,5, último 2.000, mínimo 1.000,5, máximo 2.000, tendencia en alza'
		);
	});

	it('takes a name and texts of your own', () => {
		render(Sparkline<number>, { values: [1], 'aria-label': 'Flat month' });
		render(Sparkline<number>, { values: [], messages: { empty: 'Nothing sold' } });
		expect(all('svg[data-sparkline]').map((s) => s.getAttribute('aria-label'))).toEqual([
			'Flat month',
			'Nothing sold'
		]);
	});

	it('reads objects through a field', () => {
		const values = [
			{ day: 'Mon', close: 2 },
			{ day: 'Tue', close: 8 }
		];
		render(Sparkline<(typeof values)[number]>, { values, y: 'close', x: 'day' });
		expect(svg().querySelector('[data-line]')!.getAttribute('d')).toBe('M0,100L100,0');
	});

	it('changes in place, with the same nodes', async () => {
		const screen = render(Sparkline<number | null>, {
			values: [1, 2, 3],
			type: 'area',
			markers: ['max']
		});
		const element = svg();
		const stop = nodes(element);
		await screen.rerender({ values: [9, null, 4, 2, 1] });
		await settle();
		expect(stop().filter((name) => name !== '#comment' && name !== '#text')).toEqual([]);
		expect(svg()).toBe(element);
		expect(element.getAttribute('aria-label')).toContain('First 9, last 1');
		expect(element.querySelector('[data-marker=max]')!.getAttribute('d')).toBe('M0,0h0');
	});
});

describe('Sparkline cell renderer', () => {
	it('writes only attributes on an update, and removes its node at the end', () => {
		const { element, cell } = mountCell([1, 2, 3], { markers: ['min'] });
		const stop = nodes(element);
		cell.update({ value: [3, 2] });
		cell.update({ value: null });
		cell.update({ value: new Float64Array([5, 1, 4]) });
		expect(stop()).toEqual([]);
		expect(svg().getAttribute('aria-label')).toBe(
			'First 5, last 4, minimum 1, maximum 5, trend down'
		);
		cell.destroy();
		expect(element.childNodes).toHaveLength(0);
	});

	it('shows nothing and says so for a value that is not a series', () => {
		mountCell('abc');
		expect(svg().getAttribute('aria-label')).toBe('No data');
		expect(svg().querySelector('path')!.getAttribute('d') ?? '').toBe('');
	});

	it('keeps its nodes when a list recycles its elements', () => {
		const rows = Array.from({ length: 500 }, (_, id) => ({
			id,
			name: `Item ${id}`,
			history: [{ close: id }, { close: id % 2 ? null : id + 1 }]
		}));
		const list = host('width:200px');
		const render = sparklineCellFor(rows, 'history', { y: 'close', name: (row) => row.name });
		const slots = rows.slice(0, 8).map((row) => {
			const element = list.appendChild(document.createElement('div'));
			return render(element, { row });
		});
		const stop = nodes(list);
		for (let start = 0; start < 490; start += 7)
			slots.forEach((slot, i) => slot.update({ row: rows[start + i]! }));
		expect(stop()).toEqual([]);
		const last = all('svg[data-sparkline]')[0]!;
		expect(last.getAttribute('aria-label')).toMatch(/^Item 483: First 483,/);
		expect(last.getAttribute('data-series')).toBe('Item 483');
		for (const slot of slots) slot.destroy();
		expect(list.querySelector('svg')).toBeNull();
		expect(document.querySelector('[data-sparkline-tooltip]')).toBeNull();
	});
});

describe('Sparkline tooltip', () => {
	it('shows the point under the pointer, and hides when the pointer leaves', async () => {
		const other = host('height:100px');
		other.textContent = 'elsewhere';
		mountCell([10, 20, 30]);
		const box = svg().getBoundingClientRect();
		await userEvent.hover(svg(), { position: { x: 2, y: 5 } });
		await vi.waitFor(() => expect(tooltip()).toBe('10'));
		await userEvent.hover(svg(), { position: { x: box.width - 3, y: 5 } });
		await vi.waitFor(() => expect(tooltip()).toBe('30'));
		await userEvent.hover(other);
		await vi.waitFor(() => expect(tooltip()).toBeNull());
	});

	it('names the point with `x`', async () => {
		const values = [
			{ day: new Date(Date.UTC(2026, 0, 5)), close: 2 },
			{ day: new Date(Date.UTC(2026, 0, 6)), close: null }
		];
		render(Sparkline<(typeof values)[number]>, {
			values,
			y: 'close',
			x: 'day',
			xFormat: { day: '2-digit', month: 'short', timeZone: 'UTC' },
			style: 'width:200px'
		});
		await userEvent.hover(svg(), { position: { x: 2, y: 5 } });
		await vi.waitFor(() => expect(tooltip()).toBe('Jan 05: 2'));
		await userEvent.hover(svg(), { position: { x: 195, y: 5 } });
		await vi.waitFor(() => expect(tooltip()).toBe('Jan 06: No value'));
	});

	it('shows the summary on keyboard focus, and Escape closes it', async () => {
		render(Sparkline<number>, { values: [1, 2], focusable: true });
		await userEvent.keyboard('{Tab}');
		await vi.waitFor(() => expect(tooltip()).toContain('First 1, last 2'));
		await userEvent.keyboard('{Escape}');
		expect(tooltip()).toBeNull();
	});

	it('shows the summary when the cell that holds it gets the keyboard focus', async () => {
		const table = host();
		table.innerHTML =
			'<table role="grid"><tbody><tr><td role="gridcell" tabindex="0"></td><td tabindex="-1">x</td></tr></tbody></table>';
		const cell = sparklineCell()(table.querySelector('td')!, { value: [4, 8] });
		cleanups.push(() => cell.destroy());
		await userEvent.keyboard('{Tab}');
		await vi.waitFor(() => expect(tooltip()).toContain('First 4, last 8'));
		table.querySelectorAll('td')[1]!.focus();
		await vi.waitFor(() => expect(tooltip()).toBeNull());
	});

	it('follows the data of a cell that changes', async () => {
		const { cell } = mountCell([10, 20]);
		await userEvent.hover(svg(), { position: { x: 2, y: 5 } });
		await vi.waitFor(() => expect(tooltip()).toBe('10'));
		cell.update({ value: [77, 20] });
		expect(tooltip()).toBe('77');
		cell.destroy();
		expect(tooltip()).toBeNull();
	});

	it('adds listeners to the document only, one time for all the cells', async () => {
		const onDocument = vi.spyOn(document, 'addEventListener');
		const off = vi.spyOn(document, 'removeEventListener');
		const onElement = vi.spyOn(Element.prototype, 'addEventListener');
		const cells = Array.from({ length: 50 }, () => mountCell([1, 2]));
		const count = onDocument.mock.calls.length;
		// Five for the tooltip, and those of the input modality of the chart.
		expect(count).toBeLessThanOrEqual(8);
		expect(count).toBeGreaterThan(0);
		expect(onElement).not.toHaveBeenCalled();
		for (const { cell } of cells) cell.destroy();
		expect(off.mock.calls.length).toBeGreaterThan(0);
		expect(document.querySelector('[data-sparkline-tooltip]')).toBeNull();
		vi.restoreAllMocks();
	});

	it('can be off', async () => {
		mountCell([1, 2], { tooltip: false });
		await userEvent.hover(svg());
		await wait(50);
		expect(document.querySelector('[data-sparkline-tooltip]')).toBeNull();
	});
});

describe('Sparkline and Chart', () => {
	const rows = [
		{ month: 'Jan', total: 4 },
		{ month: 'Feb', total: 9 },
		{ month: 'Mar', total: null },
		{ month: 'Apr', total: 6 },
		{ month: 'May', total: 12 },
		{ month: 'Jun', total: 7 }
	];
	/** The points of the paths, in pixels of a box of 200 by 40. */
	const pixels = (path: string, x = 1, y = 1) =>
		[...path.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(([, a, b]) => [+a! * x, +b! * y]);
	const theme = () => {
		const sheet = document.createElement('style');
		sheet.textContent =
			'.theme{color:rgb(1,2,3)}.theme svg{display:block;overflow:visible}.theme [data-line]{stroke-width:2;stroke-linejoin:round}.theme [data-area]{opacity:.2}';
		document.head.append(sheet);
		cleanups.push(() => sheet.remove());
	};
	const paintOf = (element: Element) => {
		const style = getComputedStyle(element);
		return [style.fill, style.stroke, style.strokeWidth, style.strokeLinejoin, style.opacity];
	};

	for (const kind of ['line', 'area'] as const)
		it(`draws the same ${kind} with the same style sheet`, async () => {
			theme();
			render(Parity, { rows, kind });
			await settle();
			const [chart, spark] = [one('[data-plot]'), svg()];
			const selector = kind === 'area' ? '[data-area]' : '[data-line]';
			const a = pixels(chart.querySelector(selector)!.getAttribute('d')!);
			const b = pixels(spark.querySelector(selector)!.getAttribute('d')!, 2, 0.4);
			expect(b).toHaveLength(a.length);
			b.forEach(([x, y], i) => {
				expect(x).toBeCloseTo(a[i]![0]!, 0);
				expect(y).toBeCloseTo(a[i]![1]!, 0);
			});
			expect(paintOf(spark.querySelector(selector)!)).toEqual(
				paintOf(chart.querySelector(selector)!)
			);
		});

	it('draws the same columns', async () => {
		theme();
		// The band scale of the chart drops a category with no value. The sparkline keeps its place.
		render(Parity, { rows: rows.filter((row) => row.total !== null), kind: 'column' });
		await settle();
		const chart = all<SVGRectElement>('[data-plot] [data-bar]').map((bar) => [
			+bar.getAttribute('x')!,
			+bar.getAttribute('y')!,
			+bar.getAttribute('width')!,
			+bar.getAttribute('height')!
		]);
		const d = one('svg[data-sparkline] [data-bar]').getAttribute('d')!;
		const spark = [...d.matchAll(/M([\d.]+),([\d.]+)h([\d.]+)v([\d.]+)/g)].map(([, x, y, w, h]) => [
			+x! * 2,
			+y! * 0.4,
			+w! * 2,
			+h! * 0.4
		]);
		expect(spark).toHaveLength(chart.length);
		spark.forEach((box, i) => box.forEach((n, k) => expect(n).toBeCloseTo(chart[i]![k]!, 0)));
	});

	it('has the data attributes of the marks', () => {
		render(Sparkline<number>, {
			values: [3, -1],
			type: 'column',
			name: 'Sales',
			baseline: true,
			markers: ['max']
		});
		expect(svg().dataset).toMatchObject({ mark: 'bar', orientation: 'vertical', series: 'Sales' });
		for (const selector of [
			'[data-bar]',
			'[data-bar][data-negative]',
			'[data-rule]',
			'[data-point][data-marker=max]'
		])
			expect(svg().querySelector(selector), selector).not.toBeNull();
	});
});

describe('Sparkline styles', () => {
	const style = (selector: string) => getComputedStyle(one<SVGPathElement>(selector));

	it('shows a value between two gaps as a dot of the size of a point of the chart', () => {
		const { element } = mountCell([1, null, 5, null, 2], { width: 200, height: 40 });
		element.style.color = 'rgb(1, 2, 3)';
		expect(style('[data-lone]').strokeLinecap).toBe('round');
		expect(style('[data-lone]').strokeWidth).toBe('6px');
		expect(style('[data-lone]').stroke).toBe('rgb(1, 2, 3)');
		expect(one('[data-lone]').getAttribute('d')!.match(/h0/g)).toHaveLength(3);
	});

	it('has the color of the text, and no color of its own', () => {
		const { element } = mountCell([1, -1], { type: 'win-loss', markers: ['max'] });
		element.style.color = 'rgb(1, 2, 3)';
		for (const path of svg().querySelectorAll('path')) {
			const paint = getComputedStyle(path);
			expect([paint.fill, paint.stroke].filter((p) => p !== 'none')).toEqual(['rgb(1, 2, 3)']);
		}
		expect(document.adoptedStyleSheets.length).toBeLessThanOrEqual(1);
	});

	it('does not reverse its x axis in a right to left page, as the chart', async () => {
		document.body.dir = 'rtl';
		mountCell([10, 20]);
		expect(getComputedStyle(svg()).transform).toBe('none');
		await userEvent.hover(svg(), { position: { x: 195, y: 5 } });
		await vi.waitFor(() => expect(tooltip()).toBe('20'));
	});

	it('keeps the tooltip right when the application mirrors it', async () => {
		const { element } = mountCell([10, 20]);
		(element.firstElementChild as SVGElement).style.transform = 'scaleX(-1)';
		await userEvent.hover(svg(), { position: { x: 195, y: 5 } });
		await vi.waitFor(() => expect(tooltip()).toBe('10'));
	});

	it('takes a size, and the class names that a theme needs', async () => {
		mountCell([1, 2], { width: 60, height: 12, class: 'spark' });
		expect(svg().getBoundingClientRect()).toMatchObject({ width: 60, height: 12 });
		await userEvent.hover(svg());
		await vi.waitFor(() =>
			expect(document.querySelector('[data-sparkline-tooltip]')!.className).toBe('spark')
		);
	});

	it('lets a rule of the application style the tooltip', async () => {
		const sheet = document.createElement('style');
		sheet.textContent = '[data-tooltip]{background:rgb(9, 9, 9)}';
		document.head.append(sheet);
		cleanups.push(() => sheet.remove());
		mountCell([1, 2]);
		await userEvent.hover(svg());
		await vi.waitFor(() => expect(style('[data-tooltip]').backgroundColor).toBe('rgb(9, 9, 9)'));
	});

	it('does not move', () => {
		mountCell([1, 2], { type: 'area' });
		for (const element of [svg(), ...svg().querySelectorAll('path')]) {
			expect(getComputedStyle(element).transitionDuration).toBe('0s');
			expect(getComputedStyle(element).animationName).toBe('none');
		}
	});

	it('uses the colors of the system with forced colors', async () => {
		const emulate = (value: string) =>
			(cdp() as unknown as { send(method: string, params: unknown): Promise<unknown> }).send(
				'Emulation.setEmulatedMedia',
				{ features: [{ name: 'forced-colors', value }] }
			);
		cleanups.push(() => void emulate(''));
		const { element } = mountCell([1, -1], { type: 'win-loss' });
		element.style.color = 'rgb(1, 2, 3)';
		await emulate('active');
		expect(style('[data-bar]').fill).not.toBe('rgb(1, 2, 3)');
		expect(style('[data-bar]').fill).toBe(style('[data-negative]').fill);
		await emulate('');
	});
});
