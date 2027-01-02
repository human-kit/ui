import { flushSync, tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { createTouchMove } from '../../test-utils/touch.js';
import type { GanttTask, GanttTaskChange } from '../types.js';
import GanttTest from './gantt-test.svelte';

type Read = { tasks: GanttTask[]; scale: string; expandedKeys: (string | number)[] | undefined };

async function show(props: Record<string, unknown> = {}) {
	const screen = await render(GanttTest, { props } as never);
	return screen.component as unknown as {
		read: () => Read;
		setTasks: (tasks: GanttTask[]) => void;
		setScale: (scale: string) => void;
	};
}

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const bar = (id: string | number) =>
	document.querySelector<HTMLElement>(`[data-task-id="${id}"]:not([data-preview])`)!;
const preview = () => document.querySelector<HTMLElement>('[data-gantt-bar][data-preview]');
const row = (id: string | number) =>
	document.querySelector<HTMLElement>(`[data-gantt-row="${id}"]`)!;
const name = (id: string | number) => row(id).querySelector<HTMLElement>('[data-gantt-label]')!;
const rows = () =>
	Array.from(document.querySelectorAll<HTMLElement>('[data-gantt-row]'), (node) =>
		node.getAttribute('data-gantt-row')
	);
const live = () =>
	Array.from(document.querySelectorAll('[aria-live]'), (node) => node.textContent).join('|');

const task = (id: number | string, start: string, end = start, more: Partial<GanttTask> = {}) => ({
	id,
	title: `Task ${id}`,
	start,
	end,
	...more
});

const TASKS: GanttTask[] = [
	{ id: 'a', title: 'Group A' },
	task(1, '2026-03-02', '2026-03-04', { parentId: 'a', progress: 50 }),
	task(2, '2026-03-05', '2026-03-06', { parentId: 'a' }),
	task(3, '2026-03-09', '2026-03-09', { milestone: true })
];

function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
	return new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		clientX: x,
		clientY: y,
		pointerId: 1,
		pointerType: 'mouse',
		buttons: type === 'pointerup' ? 0 : 1,
		...init
	});
}

function drag(target: HTMLElement, x: number, y = 0, { drop = true, touch = false } = {}) {
	const box = target.getBoundingClientRect();
	const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
	const init = touch ? { pointerType: 'touch' } : {};
	target.dispatchEvent(pointer('pointerdown', from.x, from.y, init));
	window.dispatchEvent(pointer('pointermove', from.x + x, from.y + y, init));
	if (drop) window.dispatchEvent(pointer('pointerup', from.x + x, from.y + y, init));
}

/** The mouse comes over a bar: it has its edges then, and not before. */
async function hover(node: HTMLElement) {
	const box = node.getBoundingClientRect();
	node.dispatchEvent(
		pointer('pointerover', box.left + box.width / 2, box.top + box.height / 2, { buttons: 0 })
	);
	await tick();
}

const ready = () =>
	expect.poll(() => document.querySelector('[data-gantt-now],[data-gantt-bar]')).not.toBeNull();

// A drop takes the click that comes with it: the tests leave a moment between two of them.
afterEach(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

describe('Gantt rows and bars', () => {
	it('draws a row and a bar for each task, and a summary for a group', async () => {
		await show({ tasks: TASKS });
		await ready();
		expect(rows()).toEqual(['a', '1', '2', '3']);
		// Three days of 40 pixels.
		expect(bar(1).offsetWidth).toBe(120);
		expect(bar('a').offsetWidth).toBe(200);
		expect(bar('a').dataset.summary).toBe('true');
		expect(bar(3).dataset.milestone).toBe('true');
		expect(bar(3).offsetWidth).toBe(24);
		expect(bar(1).style.getPropertyValue('--gantt-progress')).toBe('50%');
	});

	it('puts a bar in the column of its first day', async () => {
		await show({ tasks: TASKS });
		await ready();
		const unit = document.querySelector<HTMLElement>('[data-gantt-unit="2026-03-02"]')!;
		expect(bar(1).getBoundingClientRect().left).toBeCloseTo(unit.getBoundingClientRect().left, 0);
	});

	it('opens at the first task', async () => {
		await show({ tasks: TASKS });
		await ready();
		await expect
			.poll(() => {
				const label = name(1).getBoundingClientRect();
				return Math.round(bar(1).getBoundingClientRect().left - label.right);
			})
			.toBe(40);
		expect(get('chart').scrollLeft).toBe(0);
	});

	it('opens at your date', async () => {
		await show({ tasks: TASKS, defaultDate: '2026-04-01' });
		const unit = () =>
			document
				.querySelector<HTMLElement>('[data-gantt-unit="2026-04-01"]')
				?.getBoundingClientRect();
		await expect
			.poll(() => Math.round((unit()?.left ?? 0) - name(1).getBoundingClientRect().right))
			.toBe(0);
	});

	it('takes new tasks', async () => {
		const { setTasks } = await show({ tasks: TASKS });
		await ready();
		setTasks([...TASKS, task(9, '2026-03-10')]);
		await expect.poll(() => bar(9)).toBeTruthy();
		setTasks([task(9, '2026-03-10')]);
		await expect.poll(rows).toEqual(['9']);
	});

	it('works with no tasks', async () => {
		await show();
		await expect.poll(() => document.querySelector('[data-gantt-now]')).not.toBeNull();
		expect(rows()).toEqual([]);
		expect(get('chart').getAttribute('aria-rowcount')).toBe('1');
	});

	it('draws only the rows and the bars on the screen', async () => {
		const tasks = Array.from({ length: 5000 }, (_, id) => task(id, '2026-03-02', '2026-03-04'));
		await show({ tasks });
		await ready();
		expect(rows().length).toBeLessThan(30);
		expect(get('chart').getAttribute('aria-rowcount')).toBe('5001');
		get('chart').scrollTop = 40 * 3000;
		await expect.poll(() => row(3000)).toBeTruthy();
		// The first row keeps the tab stop.
		expect(rows()[0]).toBe('0');
		expect(rows().length).toBeLessThan(32);
	});

	it('draws only the time on the screen', async () => {
		// The chart opens at today: the clock must stay far from the far task.
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-03-09T12:00:00Z'));
		await show({ tasks: [task(1, '2020-01-01'), task(2, '2026-12-31')], scale: 'hour' });
		await ready();
		expect(document.querySelectorAll('[data-gantt-unit]').length).toBeLessThan(60);
		expect(bar(2)).toBeNull();
		vi.useRealTimers();
	});
});

describe('Gantt groups', () => {
	it('closes and opens a group with its icon', async () => {
		const onExpandedKeysChange = vi.fn();
		const { read } = await show({ tasks: TASKS, onExpandedKeysChange });
		await ready();
		expect(row('a').getAttribute('aria-expanded')).toBe('true');
		row('a').querySelector<HTMLElement>('[data-gantt-toggle]')!.click();
		await expect.poll(rows).toEqual(['a', '3']);
		expect(row('a').getAttribute('aria-expanded')).toBe('false');
		expect(read().expandedKeys).not.toContain('a');
		expect(onExpandedKeysChange).toHaveBeenCalledOnce();
		row('a').querySelector<HTMLElement>('[data-gantt-toggle]')!.click();
		await expect.poll(() => rows().length).toBe(4);
	});

	it('starts with your open groups', async () => {
		await show({ tasks: TASKS, expandedKeys: [] });
		await ready();
		expect(rows()).toEqual(['a', '3']);
	});

	it('tells the level and the place of a row', async () => {
		await show({ tasks: TASKS });
		await ready();
		expect(row(2).getAttribute('aria-level')).toBe('2');
		expect(row(2).getAttribute('aria-posinset')).toBe('2');
		expect(row(2).getAttribute('aria-setsize')).toBe('2');
		expect(row(2).getAttribute('aria-rowindex')).toBe('4');
		expect(row(2).hasAttribute('aria-expanded')).toBe(false);
	});
});

describe('Gantt scales', () => {
	it.each([
		['hour', '2026-03-02', 24 * 48],
		['week', '2026-03-02', 84 / 7],
		['month', '2026-03-02', 4],
		['year', '2026-03-02', 4]
	])('draws one day with the %s scale', async (scale, date, width) => {
		await show({ tasks: [task(1, date)], scale });
		await ready();
		expect(bar(1).getBoundingClientRect().width).toBeCloseTo(width, 0);
		expect(document.querySelectorAll('[data-gantt-unit]').length).toBeGreaterThan(3);
	});

	it('goes through the scales, and stops at the ends', async () => {
		const onScaleChange = vi.fn();
		const { read } = await show({ tasks: TASKS, scales: ['day', 'month'], onScaleChange });
		await ready();
		expect(get('zoom-in').getAttribute('aria-disabled')).toBe('true');
		get('zoom-out').click();
		await expect.poll(() => read().scale).toBe('month');
		expect(onScaleChange).toHaveBeenCalledWith('month');
		await expect.poll(() => get('zoom-out').getAttribute('aria-disabled')).toBe('true');
		get('zoom-in').click();
		await expect.poll(() => read().scale).toBe('day');
	});

	it('keeps the middle of the screen in place', async () => {
		const { setScale } = await show({ tasks: [task(1, '2024-01-01'), task(2, '2026-12-31')] });
		await ready();
		const chart = get('chart');
		chart.scrollLeft = 20_000;
		await tick();
		const middle = () => {
			const x = chart.getBoundingClientRect().left + 200 + 300;
			return Array.from(document.querySelectorAll<HTMLElement>('[data-gantt-unit]'))
				.find((unit) => unit.getBoundingClientRect().right > x)
				?.dataset.ganttUnit?.slice(0, 7);
		};
		await expect.poll(middle).toMatch(/^2025/);
		const before = middle();
		setScale('month');
		await expect.poll(() => get('root').dataset.scale).toBe('month');
		await expect.poll(middle).toBe(before);
	});

	it('goes to today, also when it is far from the tasks', async () => {
		await show({ tasks: [task(1, '2020-01-01')] });
		await ready();
		expect(document.querySelector('[data-gantt-now]')).toBeNull();
		get('today').click();
		await expect
			.poll(() => {
				const line = document.querySelector('[data-gantt-now]')?.getBoundingClientRect();
				const box = get('chart').getBoundingClientRect();
				return !!line && line.left > box.left + 200 && line.left < box.right;
			})
			.toBe(true);
	});

	it('writes the units in the language of the page', async () => {
		await show({ tasks: TASKS, scale: 'quarter', locale: 'es' });
		await ready();
		expect(document.querySelector('[data-gantt-unit]')?.textContent?.trim()).toMatch(/^T[1-4]$/);
		expect(document.querySelector('[data-gantt-label-header]')?.textContent?.trim()).toBe('Tarea');
	});
});

describe('Gantt time zones', () => {
	it('puts a time in the zone of the screen', async () => {
		await show({
			tasks: [task(1, '2026-03-02T23:00:00Z', '2026-03-03T01:00:00Z')],
			scale: 'hour',
			timeZone: 'Asia/Tokyo'
		});
		await ready();
		// The next day in Tokyo.
		const unit = Array.from(
			document.querySelectorAll<HTMLElement>('[data-gantt-unit="2026-03-03"]')
		).find((node) => node.textContent?.trim() === '8 AM')!;
		expect(bar(1).getBoundingClientRect().left).toBeCloseTo(unit.getBoundingClientRect().left, 0);
		expect(bar(1).offsetWidth).toBe(96);
	});

	it('gives back the offset of the zone', async () => {
		const onTaskChange = vi.fn();
		await show({
			tasks: [task(1, '2026-03-02T14:00:00Z', '2026-03-02T16:00:00Z')],
			timeZone: 'America/Bogota',
			onTaskChange
		});
		await ready();
		drag(bar(1), 40);
		expect(onTaskChange.mock.calls[0][0]).toMatchObject({
			start: '2026-03-03T09:00:00-05:00',
			end: '2026-03-03T11:00:00-05:00'
		});
	});
});

describe('Gantt pointer', () => {
	it('moves a bar by full days', async () => {
		const onTaskChange = vi.fn();
		const { read } = await show({ tasks: TASKS, onTaskChange });
		await ready();
		drag(bar(1), 85, 0, { drop: false });
		await expect.poll(preview).not.toBeNull();
		expect(bar(1).dataset.dragging).toBe('true');
		expect(get('root').dataset.dragging).toBe('move');
		window.dispatchEvent(pointer('pointerup', 0, 0));
		await expect
			.poll(() => read().tasks[1])
			.toMatchObject({ start: '2026-03-04', end: '2026-03-06' });
		expect(onTaskChange).toHaveBeenCalledOnce();
		expect(onTaskChange.mock.calls[0][0]).toMatchObject({
			kind: 'move',
			reason: 'pointer',
			task: { id: 1 }
		});
		expect(preview()).toBeNull();
	});

	it('marks a bar as pressed from the press to the lift, and not after a cancel', async () => {
		await show({ tasks: TASKS });
		await ready();
		const box = bar(1).getBoundingClientRect();
		const [x, y] = [box.left + 10, box.top + 5];
		bar(1).dispatchEvent(pointer('pointerdown', x, y));
		expect(bar(1).dataset.pressed).toBe('true');
		window.dispatchEvent(pointer('pointerup', x, y));
		expect(bar(1).dataset.pressed).toBeUndefined();

		// A touch that becomes a scroll: the browser cancels the pointer.
		const touch = { pointerType: 'touch' };
		bar(1).dispatchEvent(pointer('pointerdown', x, y, touch));
		expect(bar(1).dataset.pressed).toBe('true');
		window.dispatchEvent(pointer('pointercancel', x, y, touch));
		expect(bar(1).dataset.pressed).toBeUndefined();
	});

	it('changes each side of a bar', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		await hover(bar(1));
		drag(bar(1).querySelector('[data-gantt-resize="end"]')!, 80);
		await expect.poll(() => read().tasks[1].end).toBe('2026-03-06');
		drag(bar(1).querySelector('[data-gantt-resize="start"]')!, 40);
		await expect.poll(() => read().tasks[1].start).toBe('2026-03-03');
	});

	// A drag with many small moves, as a hand makes it. The edge of the bar is near the labels, thus
	// the chart grows under the pointer while the preview passes its start.
	async function pull(edge: HTMLElement, pixels: number, steps = 20, hold = 0) {
		const box = edge.getBoundingClientRect();
		const x = edge.dataset.ganttResize === 'end' ? box.right - 2 : box.left + 2;
		await sweep(edge, x, box.top + box.height / 2, pixels, steps, hold);
	}

	// A pointer id of its own: the browser sends a move of the real mouse after a change of layout.
	const own = { pointerId: 7 };

	async function sweep(
		source: HTMLElement,
		x: number,
		y: number,
		pixels: number,
		steps = 20,
		hold = 0
	) {
		source.dispatchEvent(pointer('pointerdown', x, y, own));
		for (let step = 1; step <= steps; step++) {
			window.dispatchEvent(pointer('pointermove', x + (pixels * step) / steps, y, own));
			await new Promise((resolve) => setTimeout(resolve, 16));
		}
		// A pointer that stays still: it must not change the date.
		await new Promise((resolve) => setTimeout(resolve, hold));
		window.dispatchEvent(pointer('pointerup', x + pixels, y, own));
		await new Promise((resolve) => setTimeout(resolve, 20));
	}

	const handle = (id: number, side: 'start' | 'end') => {
		bar(id).dispatchEvent(pointer('pointerover', 0, 0, { buttons: 0 }));
		flushSync();
		return bar(id).querySelector<HTMLElement>(`[data-gantt-resize="${side}"]`)!;
	};
	const dayWidth = () =>
		document.querySelector<HTMLElement>('[data-gantt-unit]')!.getBoundingClientRect().width;

	it('moves the start by the way of the pointer when the preview passes the start of the chart', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		await pull(handle(1, 'start'), -dayWidth());
		expect(read().tasks[1].start).toBe('2026-03-01');
	});

	it('does the same for two days, and when the start goes later', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		await pull(handle(1, 'start'), -2 * dayWidth());
		expect(read().tasks[1].start).toBe('2026-02-28');
		await pull(handle(1, 'start'), 2 * dayWidth());
		expect(read().tasks[1].start).toBe('2026-03-02');
	});

	it('moves the end by the way of the pointer near the end of the chart', async () => {
		const tasks = [task(1, '2026-03-02', '2026-03-04'), task(2, '2026-03-05', '2026-03-24')];
		const { read } = await show({ tasks });
		await ready();
		const chart = get('chart');
		const edge = handle(2, 'end');
		const gap = chart.getBoundingClientRect().right - 100 - edge.getBoundingClientRect().right;
		chart.scrollLeft -= gap;
		await tick();
		await pull(edge, dayWidth());
		expect(read().tasks[1].end).toBe('2026-03-25');
		await pull(handle(2, 'end'), -2 * dayWidth());
		expect(read().tasks[1].end).toBe('2026-03-23');
	});

	it('does the same with the week scale', async () => {
		const { read } = await show({ tasks: TASKS, scale: 'week' });
		await ready();
		await pull(handle(1, 'start'), -dayWidth() / 7);
		expect(read().tasks[1].start).toBe('2026-03-01');
	});

	it('moves a bar by the way of the pointer near the start of the chart', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		const box = bar(1).getBoundingClientRect();
		await sweep(bar(1), box.left + 30, box.top + box.height / 2, -2 * dayWidth());
		expect(read().tasks[1].start).toBe('2026-02-28');
		expect(read().tasks[1].end).toBe('2026-03-02');
	});

	it('scrolls through the dates of the chart at the edge, and stops at the end of them', async () => {
		// Dates past the screen: the chart has room to scroll.
		await show({ tasks: TASKS, end: '2026-05-31' });
		await ready();
		const chart = get('chart');
		chart.scrollLeft = 80;
		await tick();
		// Firefox rounds a scroll to device pixels.
		expect(chart.scrollLeft).toBeCloseTo(80, 0);
		const edge = handle(2, 'start');
		const box = edge.getBoundingClientRect();
		const y = box.top + 5;
		edge.dispatchEvent(pointer('pointerdown', box.left + 2, y, own));
		window.dispatchEvent(pointer('pointermove', box.left - 20, y, own));
		window.dispatchEvent(pointer('pointermove', box.left - 60, y, own));
		window.dispatchEvent(pointer('pointermove', box.left - 70, y, own));
		await expect.poll(() => chart.scrollLeft).toBeLessThan(80);
		// The scroll stops at the first date that the chart had, and then the pointer that stays moves no more.
		let stop = -1;
		await expect
			.poll(async () => {
				await new Promise((resolve) => setTimeout(resolve, 400));
				const same = chart.scrollLeft === stop;
				stop = chart.scrollLeft;
				return same;
			})
			.toBe(true);
		await new Promise((resolve) => setTimeout(resolve, 400));
		expect(chart.scrollLeft).toBe(stop);
		window.dispatchEvent(pointer('pointerup', box.left - 70, y, own));
	});

	it('does not scroll for a press in the zone of the edge', async () => {
		// Dates past the screen: the chart has room to scroll.
		await show({ tasks: TASKS, end: '2026-05-31' });
		await ready();
		const chart = get('chart');
		chart.scrollLeft = 80;
		await tick();
		// Firefox rounds a scroll to device pixels.
		expect(chart.scrollLeft).toBeCloseTo(80, 0);
		const edge = handle(2, 'start');
		const box = edge.getBoundingClientRect();
		const y = box.top + 5;
		edge.dispatchEvent(pointer('pointerdown', box.left - 20, y, own));
		window.dispatchEvent(pointer('pointermove', box.left - 22, y, own));
		await new Promise((resolve) => setTimeout(resolve, 300));
		expect(chart.scrollLeft).toBeCloseTo(80, 0);
		window.dispatchEvent(pointer('pointerup', box.left - 22, y, own));
	});

	// The pixels of some days, for a scale in which a day is a few pixels.
	const daysOf = (scale: string) => (scale === 'month' ? 3 : 1);
	const pixelsOf = (scale: string) => {
		const unit = dayWidth();
		return daysOf(scale) * (scale === 'day' ? unit : unit / (scale === 'week' ? 7 : 30));
	};
	const shifted = (date: string, days: number) =>
		new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

	it.each(['day', 'week', 'month'])(
		'keeps the date of a pointer that stays at the start of the chart, with the %s scale',
		async (scale) => {
			// A long bar: a bar of three days is too narrow for edges with the month scale.
			const tasks = TASKS.map((item) => (item.id === 1 ? { ...item, end: '2026-06-30' } : item));
			const { read } = await show({ tasks, scale });
			await ready();
			const days = daysOf(scale);
			const pixels = pixelsOf(scale);
			await pull(handle(1, 'start'), -pixels, 20, 1200);
			expect(read().tasks[1].start).toBe(shifted('2026-03-02', -days));
			// A point of the long bar that is on the screen.
			const box = bar(1).getBoundingClientRect();
			await sweep(bar(1), box.left + 100, box.top + 5, -pixels, 20, 1200);
			expect(read().tasks[1].start).toBe(shifted('2026-03-02', -2 * days));
		}
	);

	it.each(['day', 'week', 'month'])(
		'scrolls no farther than the end of the chart, with the %s scale',
		async (scale) => {
			const tasks = [task(1, '2026-03-02', '2026-03-04'), task(2, '2026-03-05', '2026-03-30')];
			const { read } = await show({ tasks, scale });
			await ready();
			const chart = get('chart');
			const edge = handle(2, 'end');
			chart.scrollLeft -=
				chart.getBoundingClientRect().right - 20 - edge.getBoundingClientRect().right;
			await tick();
			const last = chart.scrollWidth - chart.clientWidth;
			const pixels = pixelsOf(scale);
			await pull(edge, pixels, 20, 1500);
			const end = read().tasks[1].end!;
			expect(chart.scrollLeft).toBeLessThanOrEqual(last + 1);
			// The scroll went through the room of the chart, and no farther: some days at the most.
			expect(Date.parse(end)).toBeLessThan(Date.parse('2026-03-30') + 12 * 86_400_000);
			expect(end >= shifted('2026-03-30', daysOf(scale))).toBe(true);
		}
	);

	it('does not move after a drop that ends a fraction of a pixel past the edge', async () => {
		// A day of 40.5 px: the days do not end on whole pixels.
		const tasks = [task(1, '2026-03-02', '2026-03-04'), task(2, '2026-03-05', '2026-03-30')];
		const { read } = await show({ tasks, unitWidth: 40.5 });
		await ready();
		const chart = get('chart');
		const edge = handle(2, 'end');
		chart.scrollLeft -=
			chart.getBoundingClientRect().right - 100 - edge.getBoundingClientRect().right;
		await tick();
		const box = edge.getBoundingClientRect();
		const [x, y] = [box.right - 2, box.top + box.height / 2];
		edge.dispatchEvent(pointer('pointerdown', x, y, own));
		window.dispatchEvent(pointer('pointermove', x - 40.5, y, own));
		flushSync();
		/** The pixels of the new end that are past the edge of the chart. */
		const past = () =>
			preview()!.getBoundingClientRect().right -
			(chart.getBoundingClientRect().left + chart.clientLeft + chart.clientWidth);
		// The chart reads a scroll at its event. A drop before that goes back to the old view.
		const scrolled = new Promise((resolve) =>
			chart.addEventListener('scroll', resolve, { once: true })
		);
		chart.scrollLeft += past() - 0.5;
		await scrolled;
		flushSync();
		expect(past()).toBeGreaterThan(0);
		expect(past()).toBeLessThan(1);
		const before = chart.scrollLeft;
		window.dispatchEvent(pointer('pointerup', x - 40.5, y, own));
		await expect.poll(() => read().tasks[1].end).toBe('2026-03-29');
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(chart.scrollLeft).toBe(before);
	});

	it('goes by a quarter of an hour with the hour scale', async () => {
		const { read } = await show({
			tasks: [task(1, '2026-03-02T10:00:00Z', '2026-03-02T12:00:00Z')],
			scale: 'hour'
		});
		await ready();
		drag(bar(1), 13);
		await expect.poll(() => read().tasks[0].start).toBe('2026-03-02T10:15:00+00:00');
	});

	it.each([
		[30, 30, '2026-03-02T10:30:00+00:00'],
		[30, 10, '2026-03-02T10:00:00Z'],
		[60, 40, '2026-03-02T11:00:00+00:00']
	])(
		'goes by snapMinutes=%i with the hour scale (a drag of %ipx)',
		async (snapMinutes, x, start) => {
			const onTaskChange = vi.fn();
			const { read } = await show({
				tasks: [task(1, '2026-03-02T10:00:00Z', '2026-03-02T12:00:00Z')],
				scale: 'hour',
				snapMinutes,
				onTaskChange
			});
			await ready();
			drag(bar(1), x);
			await expect.poll(() => read().tasks[0].start).toBe(start);
		}
	);

	it('does not move a group, a disabled task, or a task of a read-only chart', async () => {
		const onTaskChange = vi.fn();
		await show({
			tasks: [...TASKS, task(8, '2026-03-02', undefined, { disabled: true })],
			onTaskChange
		});
		await ready();
		drag(bar('a'), 80);
		drag(bar(8), 80);
		expect(onTaskChange).not.toHaveBeenCalled();
		expect(bar(8).querySelector('[data-gantt-resize]')).toBeNull();
	});

	it('has no handles when it is read-only', async () => {
		const onTaskPress = vi.fn();
		await show({ tasks: TASKS, readonly: true, onTaskPress });
		await ready();
		expect(document.querySelector('[data-gantt-resize]')).toBeNull();
		expect(bar(1).hasAttribute('aria-describedby')).toBe(false);
		bar(1).click();
		expect(onTaskPress).toHaveBeenCalledOnce();
	});

	it('refuses a bad place', async () => {
		const onTaskChange = vi.fn();
		await show({
			tasks: TASKS,
			onTaskChange,
			canChange: ({ start }: GanttTaskChange) => start < '2026-03-03'
		});
		await ready();
		drag(bar(1), 85, 0, { drop: false });
		await expect.poll(() => preview()?.dataset.invalid).toBe('true');
		window.dispatchEvent(pointer('pointerup', 0, 0));
		await tick();
		expect(onTaskChange).not.toHaveBeenCalled();
	});

	it('keeps a task in the dates of the chart', async () => {
		const onTaskChange = vi.fn();
		await show({ tasks: TASKS, start: '2026-03-02', end: '2026-03-31', onTaskChange });
		await ready();
		expect(document.querySelector('[data-gantt-unit]')?.getAttribute('data-gantt-unit')).toBe(
			'2026-03-02'
		);
		drag(bar(1), -45);
		expect(onTaskChange).not.toHaveBeenCalled();
	});

	it('waits for a promise, and goes back when it fails', async () => {
		let settle: (value: boolean) => void = () => {};
		const { read } = await show({
			tasks: TASKS,
			onTaskChange: () => new Promise<boolean>((resolve) => (settle = resolve))
		});
		await ready();
		const before = bar(1).getBoundingClientRect().left;
		drag(bar(1), 80);
		await expect.poll(() => bar(1).dataset.pending).toBe('true');
		expect(bar(1).getBoundingClientRect().left).toBeCloseTo(before + 80, 0);
		settle(false);
		await expect.poll(() => bar(1).dataset.pending).toBeUndefined();
		expect(bar(1).getBoundingClientRect().left).toBeCloseTo(before, 0);
		expect(read().tasks).toBe(TASKS);
	});

	it('writes nothing with controlledTasks', async () => {
		const onTaskChange = vi.fn();
		const { read } = await show({ tasks: TASKS, controlledTasks: true, onTaskChange });
		await ready();
		drag(bar(1), 80);
		expect(onTaskChange).toHaveBeenCalledOnce();
		await tick();
		expect(read().tasks).toBe(TASKS);
	});

	it('grows the chart for a bar that goes past its start', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		drag(bar(1), -200, 0, { drop: false });
		await expect.poll(() => preview()).not.toBeNull();
		await expect.poll(() => get('chart').scrollLeft).toBeGreaterThan(0);
		window.dispatchEvent(pointer('pointerup', 0, 0));
		await expect.poll(() => read().tasks[1].start! < '2026-03-02').toBe(true);
		await expect
			.poll(() => document.querySelector<HTMLElement>('[data-gantt-unit]')!.dataset.ganttUnit)
			.toBe(new Date(Date.parse(read().tasks[1].start!) - 86_400_000).toISOString().slice(0, 10));
	});

	it('keeps the other bars in place when the first one moves later', async () => {
		await show({ tasks: TASKS });
		await ready();
		const before = bar(3).getBoundingClientRect().left;
		drag(bar(1), 120);
		await expect.poll(() => bar(1).dataset.dragging).toBeUndefined();
		await tick();
		expect(bar(3).getBoundingClientRect().left).toBeCloseTo(before, 0);
	});

	it('takes a finger only after it stays', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		drag(bar(1), 80, 0, { touch: true });
		await tick();
		expect(read().tasks).toBe(TASKS);
		const box = bar(1).getBoundingClientRect();
		const touch = { pointerType: 'touch' };
		bar(1).dispatchEvent(pointer('pointerdown', box.left + 9, box.top + 9, touch));
		await expect.poll(() => bar(1).dataset.dragging).toBe('true');
		window.dispatchEvent(pointer('pointermove', box.left + 49, box.top + 9, touch));
		window.dispatchEvent(pointer('pointerup', box.left + 49, box.top + 9, touch));
		await expect.poll(() => read().tasks[1].start).toBe('2026-03-03');
	});

	it('gives a press for a finger that holds a bar and lifts without a move', async () => {
		const onTaskPress = vi.fn();
		const onTaskChange = vi.fn();
		await show({ tasks: TASKS, onTaskPress, onTaskChange });
		await ready();
		const box = bar(1).getBoundingClientRect();
		const touch = { pointerType: 'touch' };
		const x = box.left + box.width / 2;
		bar(1).dispatchEvent(pointer('pointerdown', x, box.top + 9, touch));
		await expect.poll(() => bar(1).dataset.dragging).toBe('true');
		window.dispatchEvent(pointer('pointerup', x, box.top + 9, touch));
		await expect.poll(() => bar(1).dataset.dragging).toBeUndefined();
		bar(1).dispatchEvent(pointer('click', x, box.top + 9, { ...touch, detail: 1 }));
		expect(onTaskPress).toHaveBeenCalledOnce();
		expect(onTaskChange).not.toHaveBeenCalled();
	});

	describe('the handles for a finger', () => {
		const touch = { pointerType: 'touch' };
		const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
		const edgeOf = (name: 'start' | 'end') =>
			bar(1).querySelector<HTMLElement>(`[data-gantt-resize="${name}"]`)!;
		const middle = (node: HTMLElement) => {
			const { left, top, width, height } = node.getBoundingClientRect();
			return { x: left + width / 2, y: top + height / 2 };
		};
		const endOf = (node: HTMLElement) => {
			const { right, top, height } = node.getBoundingClientRect();
			return { x: right - 3, y: top + height / 2 };
		};
		function tap(target: HTMLElement) {
			const { x, y } = middle(target);
			target.dispatchEvent(pointer('pointerdown', x, y, touch));
			window.dispatchEvent(pointer('pointerup', x, y, touch));
			target.click();
		}

		it('does not take an edge before a tap, and a swipe on it scrolls', async () => {
			await show({ tasks: TASKS });
			await ready();
			bar(1).dispatchEvent(pointer('pointerover', 0, 0, { ...touch, buttons: 0 }));
			await tick();
			// A finger has no edge before the tap: its swipe on the end of the bar is a swipe on a body.
			expect(bar(1).querySelector('[data-gantt-resize]')).toBeNull();
			expect(bar(1).dataset.handlesActive).toBeUndefined();
			const { x, y } = endOf(bar(1));
			bar(1).dispatchEvent(pointer('pointerdown', x, y, touch));
			window.dispatchEvent(pointer('pointermove', x, y + 40, touch));
			await wait(300);
			expect(preview()).toBeNull();
			expect(get('root').dataset.dragging).toBeUndefined();
		});

		it('moves the bar when a finger holds an edge that is not active', async () => {
			await show({ tasks: TASKS });
			await ready();
			const { x, y } = endOf(bar(1));
			bar(1).dispatchEvent(pointer('pointerdown', x, y, touch));
			await expect.poll(preview).not.toBeNull();
			expect(get('root').dataset.dragging).toBe('move');
			window.dispatchEvent(pointer('pointercancel', x, y, touch));
		});

		it('activates the handles of a bar that a finger taps, or holds', async () => {
			await show({ tasks: TASKS });
			await ready();
			tap(bar(1));
			await expect.poll(() => bar(1).dataset.handlesActive).toBe('true');
			const height = edgeOf('end').getBoundingClientRect().width;
			expect(height).toBeGreaterThan(0);
			expect(height).toBeLessThanOrEqual(24 + 8);
			expect(edgeOf('end').style.touchAction).toBe('none');
			tap(bar(2));
			await expect.poll(() => bar(1).dataset.handlesActive).toBeUndefined();
			expect(bar(2).dataset.handlesActive).toBe('true');
			await wait(10);
			const { x, y } = middle(bar(1));
			bar(1).dispatchEvent(pointer('pointerdown', x, y, touch));
			await expect.poll(preview).not.toBeNull();
			expect(bar(1).dataset.handlesActive).toBe('true');
			expect(bar(2).dataset.handlesActive).toBeUndefined();
			window.dispatchEvent(pointer('pointercancel', x, y, touch));
		});

		it('resizes at once with an active handle, and hides it on Escape', async () => {
			const { read } = await show({ tasks: TASKS });
			await ready();
			tap(bar(1));
			await expect.poll(() => bar(1).dataset.handlesActive).toBe('true');
			const { x, y } = middle(edgeOf('end'));
			edgeOf('end').dispatchEvent(pointer('pointerdown', x, y, touch));
			window.dispatchEvent(pointer('pointermove', x + 10, y, touch));
			window.dispatchEvent(pointer('pointermove', x + 40, y, touch));
			await expect.poll(() => get('root').dataset.dragging).toBe('resize');
			window.dispatchEvent(pointer('pointerup', x + 40, y, touch));
			await expect.poll(() => read().tasks[1].end).toBe('2026-03-05');
			await wait(10);
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
			await expect.poll(() => bar(1).dataset.handlesActive).toBeUndefined();
		});

		it('hides the handles with a press somewhere else', async () => {
			await show({ tasks: TASKS });
			await ready();
			tap(bar(1));
			await expect.poll(() => bar(1).dataset.handlesActive).toBe('true');
			get('root').dispatchEvent(pointer('pointerdown', 1, 1, touch));
			window.dispatchEvent(pointer('pointerup', 1, 1, touch));
			await expect.poll(() => bar(1).dataset.handlesActive).toBeUndefined();
		});

		// A field on the page can have the focus while the handles show, such as one in a dialog.
		it('keeps the handles for the Escape of an IME composition', async () => {
			await show({ tasks: TASKS });
			await ready();
			tap(bar(1));
			await expect.poll(() => bar(1).dataset.handlesActive).toBe('true');
			for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
				window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', ...init }));
				await tick();
				expect(bar(1).dataset.handlesActive, JSON.stringify(init)).toBe('true');
			}
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
			await expect.poll(() => bar(1).dataset.handlesActive).toBeUndefined();
		});

		it('keeps the mouse as it was, and stops zoom and the menu of a long press', async () => {
			const { read } = await show({ tasks: TASKS });
			await ready();
			expect(getComputedStyle(document.querySelector('[data-gantt-chart]')!).touchAction).toBe(
				'manipulation'
			);
			const style = getComputedStyle(bar(1));
			expect(style.userSelect ?? style.webkitUserSelect).toBe('none');
			await hover(bar(1));
			drag(edgeOf('end'), 80);
			await expect.poll(() => read().tasks[1].end).toBe('2026-03-06');
			await wait(10);
			bar(1).click();
			expect(bar(1).dataset.handlesActive).toBeUndefined();
		});
	});

	it('presses a bar and a name, but not after a drag', async () => {
		const onTaskPress = vi.fn();
		await show({ tasks: TASKS, onTaskPress });
		await ready();
		await userEvent.click(bar(2));
		expect(onTaskPress.mock.calls[0][0]).toMatchObject({ id: 2 });
		expect(onTaskPress.mock.calls[0][1]).toMatchObject({ element: bar(2), reason: 'pointer' });
		name(3).click();
		expect(onTaskPress.mock.calls[1][0]).toMatchObject({ id: 3 });
	});

	it('leaves a control in a bar alone', async () => {
		const onTaskPress = vi.fn();
		const onTaskChange = vi.fn();
		await show({ tasks: TASKS, custom: true, onTaskPress, onTaskChange });
		await ready();
		get('inner-1').click();
		drag(get('inner-1'), 80);
		expect(onTaskPress).not.toHaveBeenCalled();
		expect(onTaskChange).not.toHaveBeenCalled();
	});
});

// A first move that lands outside of the pressed bar must be one that the page can cancel: the
// browser finds the listener of the chart there.
describe('Gantt: the first move of a finger', () => {
	const touch = { pointerType: 'touch' };
	/** Whether the page cancels a move of a finger that reaches this element. */
	const cancels = (node: Element) => {
		const move = createTouchMove();
		node.dispatchEvent(move);
		return move.defaultPrevented;
	};

	it('cancels the move far from the pressed bar, only during a drag', async () => {
		await show({ tasks: TASKS });
		await ready();
		const far = [row(2), get('chart').querySelector('[data-gantt-header]')!];
		expect(far.map(cancels)).toEqual([false, false]);
		const { left, top, width, height } = bar(1).getBoundingClientRect();
		const [x, y] = [left + width / 2, top + height / 2];
		bar(1).dispatchEvent(pointer('pointerdown', x, y, touch));
		expect(far.map(cancels)).toEqual([false, false]);
		await new Promise((resolve) => setTimeout(resolve, 300));
		expect(far.map(cancels)).toEqual([true, true]);
		window.dispatchEvent(pointer('pointercancel', x, y, touch));
		expect(far.map(cancels)).toEqual([false, false]);
	});

	it('listens to no finger on a read-only chart', async () => {
		const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
		const listening = () =>
			add.mock.contexts.filter(
				(node, index) => add.mock.calls[index][0] === 'touchmove' && node instanceof HTMLElement
			);
		await show({ tasks: TASKS, readonly: true });
		await ready();
		expect(listening()).toEqual([]);
		add.mockRestore();
	});

	it('listens on an editable chart', async () => {
		const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
		await show({ tasks: TASKS });
		await ready();
		const nodes = add.mock.contexts.filter((_, index) => add.mock.calls[index][0] === 'touchmove');
		expect(nodes).toContain(get('chart'));
		add.mockRestore();
	});
});

describe('Gantt with rows', () => {
	const ROWS = [
		{ id: 'r1', title: 'Room 1' },
		{ id: 'r2', title: 'Room 2' }
	];
	const BOOKINGS = [
		task(1, '2026-03-02', '2026-03-04', { rowId: 'r1' }),
		task(2, '2026-03-03', '2026-03-05', { rowId: 'r1' }),
		task(3, '2026-03-02', '2026-03-02', { rowId: 'r2' })
	];

	it('puts tasks at the same time on two lines', async () => {
		await show({ tasks: BOOKINGS, rows: ROWS });
		await ready();
		expect(rows()).toEqual(['r1', 'r2']);
		expect(row('r1').offsetHeight).toBe(80);
		const [first, second] = [bar(1), bar(2)].map((node) => node.getBoundingClientRect().top);
		expect(second - first).toBeCloseTo(40, 0);
	});

	it('moves a task to a different row with the pointer', async () => {
		const { read } = await show({ tasks: BOOKINGS, rows: ROWS });
		await ready();
		drag(bar(3), 0, -60);
		await expect.poll(() => read().tasks[2]).toMatchObject({ rowId: 'r1', start: '2026-03-02' });
	});

	it('moves a task to a different row with the keyboard, and keeps the focus on it', async () => {
		const { read } = await show({ tasks: BOOKINGS, rows: ROWS });
		await ready();
		bar(3).focus();
		await userEvent.keyboard(' {ArrowUp} ');
		await expect.poll(() => read().tasks[2].rowId).toBe('r1');
		await expect.poll(() => document.activeElement === bar(3)).toBe(true);
	});

	it('goes between the tasks of a row', async () => {
		await show({ tasks: BOOKINGS, rows: ROWS });
		await ready();
		name('r1').focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement === bar(1)).toBe(true);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement === bar(2)).toBe(true);
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement === bar(3)).toBe(true);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => document.activeElement === name('r2')).toBe(true);
	});
});

describe('Gantt, the edge of the chart above and below', () => {
	// Forty rows of one task: more than the 400px of the chart.
	const IDS = Array.from({ length: 40 }, (_, index) => index + 1);
	const tasks = IDS.map((id) => task(id, '2026-03-02', '2026-03-06', { rowId: `r${id}` }));

	/** Takes a bar, and holds the pointer at the bottom of the chart. */
	async function hold(target: HTMLElement) {
		const box = target.getBoundingClientRect();
		const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
		const bottom = get('chart').getBoundingClientRect().bottom;
		target.dispatchEvent(pointer('pointerdown', from.x, from.y));
		window.dispatchEvent(pointer('pointermove', from.x, bottom - 20));
		window.dispatchEvent(pointer('pointermove', from.x, bottom - 3));
		await new Promise((resolve) => setTimeout(resolve, 200));
		const { scrollTop } = get('chart');
		window.dispatchEvent(pointer('pointercancel', from.x, bottom - 3));
		return scrollTop;
	}

	it('does not scroll the rows for a move of a task along the dates', async () => {
		await show({ tasks });
		await ready();
		expect(await hold(bar(1))).toBe(0);
	});

	it('does not scroll the rows for a resize', async () => {
		await show({ tasks, rows: IDS.map((id) => ({ id: `r${id}` })) });
		await ready();
		await hover(bar(1));
		expect(await hold(bar(1).querySelector<HTMLElement>('[data-gantt-resize="end"]')!)).toBe(0);
	});

	it('scrolls the rows for a move that can go to a different row', async () => {
		await show({ tasks, rows: IDS.map((id) => ({ id: `r${id}` })) });
		await ready();
		expect(await hold(bar(1))).toBeGreaterThan(0);
	});
});

describe('Gantt dependencies', () => {
	const link = () => document.querySelectorAll<SVGPathElement>('[data-gantt-link]');

	it('draws a line, and marks a broken one', async () => {
		await show({
			tasks: TASKS,
			dependencies: [
				{ from: 1, to: 2 },
				{ from: 3, to: 1 },
				{ from: 1, to: 'gone' }
			]
		});
		await ready();
		expect(link()).toHaveLength(2);
		expect(link()[0].dataset.broken).toBeUndefined();
		expect(link()[1].dataset.broken).toBe('true');
		expect(bar(2).getAttribute('aria-label')).toContain('depends on Task 1');
	});

	it('follows a bar during a drag', async () => {
		await show({ tasks: TASKS, dependencies: [{ from: 1, to: 2 }] });
		await ready();
		const before = link()[0].getAttribute('d');
		drag(bar(2), 80, 0, { drop: false });
		await expect.poll(() => link()[0].getAttribute('d')).not.toBe(before);
		window.dispatchEvent(pointer('pointercancel', 0, 0));
		await expect.poll(() => link()[0].getAttribute('d')).toBe(before);
	});

	it('goes to the group when it is closed', async () => {
		await show({
			tasks: TASKS,
			dependencies: [
				{ from: 1, to: 2 },
				{ from: 2, to: 3 }
			],
			expandedKeys: []
		});
		await ready();
		// The line between two tasks of the same group is not there.
		expect(link()).toHaveLength(1);
	});
});

describe('Gantt keyboard', () => {
	it('is one tab stop', async () => {
		await show({ tasks: TASKS, readonly: true });
		await ready();
		get('today').focus();
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(name('a'));
		expect(name('a').dataset.focusVisible).toBe('true');
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(get('after'));
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(document.activeElement).toBe(name('a'));
	});

	it('goes through the rows, and opens and closes a group', async () => {
		await show({ tasks: TASKS });
		await ready();
		name('a').focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement === name(1)).toBe(true);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => document.activeElement === name('a')).toBe(true);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(rows).toEqual(['a', '3']);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => rows().length).toBe(4);
		await userEvent.keyboard('{End}');
		await expect.poll(() => document.activeElement === name(3)).toBe(true);
		await userEvent.keyboard('{Home}');
		await expect.poll(() => document.activeElement === name('a')).toBe(true);
		await userEvent.keyboard('{Enter}');
		await expect.poll(rows).toEqual(['a', '3']);
	});

	it('goes to a row that is not in the document yet', async () => {
		await show({ tasks: Array.from({ length: 3000 }, (_, id) => task(id, '2026-03-02')) });
		await ready();
		name(0).focus();
		await userEvent.keyboard('{End}');
		await expect
			.poll(() => document.activeElement?.closest('[data-gantt-row]') === row(2999))
			.toBe(true);
		const box = get('chart').getBoundingClientRect();
		await expect.poll(() => row(2999).getBoundingClientRect().bottom <= box.bottom + 1).toBe(true);
	});

	it('moves a task, and says each step', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		bar(1).focus();
		await userEvent.keyboard(' ');
		await expect.poll(live).toContain('Task 1');
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		await expect.poll(live).toMatch(/Mar 4\s–\s6, 2026/);
		expect(read().tasks).toBe(TASKS);
		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => read().tasks[1])
			.toMatchObject({ start: '2026-03-04', end: '2026-03-06' });
		await expect.poll(live).toMatch(/Task 1 is now at Mar 4/);
		await expect.poll(() => document.activeElement === bar(1)).toBe(true);
	});

	it('changes the end with Shift, and moves a page', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		bar(1).focus();
		await userEvent.keyboard(' {Shift>}{ArrowRight}{/Shift} ');
		await expect
			.poll(() => read().tasks[1])
			.toMatchObject({ start: '2026-03-02', end: '2026-03-05' });
		await expect.poll(() => document.activeElement === bar(1)).toBe(true);
		await userEvent.keyboard(' {PageDown} ');
		await expect
			.poll(() => read().tasks[1])
			.toMatchObject({ start: '2026-03-09', end: '2026-03-12' });
	});

	it('cancels with Escape', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		bar(1).focus();
		await userEvent.keyboard(' {ArrowRight}{Escape}');
		await expect.poll(preview).toBeNull();
		expect(read().tasks).toBe(TASKS);
		await expect.poll(() => document.activeElement === bar(1)).toBe(true);
	});

	it('goes back to the view of the pick-up with Escape, and has no limit for the keys', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		const chart = get('chart');
		const before = chart.scrollLeft;
		bar(1).focus();
		await userEvent.keyboard(' ' + '{PageDown}'.repeat(12));
		await expect.poll(() => chart.scrollLeft).toBeGreaterThan(before + 1000);
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => Math.abs(chart.scrollLeft - before)).toBeLessThan(2);
		await expect.poll(() => document.activeElement === bar(1)).toBe(true);
		expect(read().tasks).toBe(TASKS);
		// The same keys, dropped, go as far as the user wants.
		await userEvent.keyboard(' ' + '{PageDown}'.repeat(12) + '{Enter}');
		await expect.poll(() => read().tasks[1].start).toBe('2026-05-25');
	});

	it('says that a key drop on a place that canChange refuses did not happen, and where the task is', async () => {
		const { read } = await show({ tasks: TASKS, canChange: () => false });
		await ready();
		bar(1).focus();
		await userEvent.keyboard(' {ArrowRight}{Enter}');
		expect(read().tasks).toBe(TASKS);
		await expect
			.poll(live)
			.toMatch(/Cannot move Task 1 to Mar 3\s–\s5, 2026\. It stays at Mar 2\s–\s4, 2026\./);
	});

	it('says where the task is when onTaskChange does not accept the change', async () => {
		const { read } = await show({ tasks: TASKS, onTaskChange: () => false });
		await ready();
		bar(1).focus();
		await userEvent.keyboard(' {ArrowRight}{Enter}');
		await expect
			.poll(live)
			.toMatch(/The change of Task 1 was not accepted\. It stays at Mar 2\s–\s4, 2026\./);
		expect(read().tasks).toBe(TASKS);
	});

	it('presses a task with Enter', async () => {
		const onTaskPress = vi.fn();
		await show({ tasks: TASKS, onTaskPress });
		await ready();
		bar(1).focus();
		await userEvent.keyboard('{Enter}');
		expect(onTaskPress.mock.calls[0][1]).toMatchObject({ reason: 'keyboard' });
	});
});

describe('Gantt from right to left', () => {
	it('starts on the right, and moves with the arrow on the left', async () => {
		const { read } = await show({ tasks: TASKS, dir: 'rtl' });
		await ready();
		await expect
			.poll(() =>
				Math.round(name(1).getBoundingClientRect().left - bar(1).getBoundingClientRect().right)
			)
			.toBe(40);
		drag(bar(1), -40);
		await expect.poll(() => read().tasks[1].start).toBe('2026-03-03');
		bar(1).focus();
		await userEvent.keyboard(' {ArrowLeft} ');
		await expect.poll(() => read().tasks[1].start).toBe('2026-03-04');
	});
});

describe('Gantt from right to left, at the edge of the chart', () => {
	it('moves the start by the way of the pointer when the preview passes the start', async () => {
		const { read } = await show({ tasks: TASKS, dir: 'rtl' });
		await ready();
		await hover(bar(1));
		const edge = bar(1).querySelector<HTMLElement>('[data-gantt-resize="start"]')!;
		const box = edge.getBoundingClientRect();
		const x = box.right - 2;
		const y = box.top + box.height / 2;
		const day = document
			.querySelector<HTMLElement>('[data-gantt-unit]')!
			.getBoundingClientRect().width;
		const own = { pointerId: 7 };
		edge.dispatchEvent(pointer('pointerdown', x, y, own));
		for (let step = 1; step <= 20; step++) {
			window.dispatchEvent(pointer('pointermove', x + (day * step) / 20, y, own));
			await new Promise((resolve) => setTimeout(resolve, 16));
		}
		window.dispatchEvent(pointer('pointerup', x + day, y, own));
		await expect.poll(() => read().tasks[1].start).toBe('2026-03-01');
	});
});

describe('Gantt, two charts on one page', () => {
	const roots = () => Array.from(document.querySelectorAll<HTMLElement>('[data-gantt-root]'));
	const barsOf = (root: HTMLElement) =>
		root.querySelectorAll('[data-gantt-bar]:not([data-preview])');

	it('keeps the keys, the drags and the ids of one chart in that chart', async () => {
		const one = await show({ tasks: [task(1, '2026-03-02', '2026-03-04')] });
		const two = await show({ tasks: [task(1, '2026-03-02', '2026-03-04')] });
		await expect.poll(() => roots().length).toBe(2);
		await expect.poll(() => barsOf(roots()[1]).length).toBe(1);
		const [first, second] = roots();
		const ids = Array.from(document.querySelectorAll('[id]'), (node) => node.id);
		expect(new Set(ids).size).toBe(ids.length);

		const target = barsOf(second)[0] as HTMLElement;
		target.focus();
		await userEvent.keyboard(' {ArrowRight}{Enter}');
		await expect.poll(() => two.read().tasks[0].start).toBe('2026-03-03');
		expect(one.read().tasks[0].start).toBe('2026-03-02');
		drag(barsOf(first)[0] as HTMLElement, 40);
		await expect.poll(() => one.read().tasks[0].start).not.toBe('2026-03-02');
		expect(two.read().tasks[0].start).toBe('2026-03-03');
		expect(first.getAttribute('data-dragging')).toBeNull();
		expect(second.getAttribute('data-dragging')).toBeNull();
	});
});

describe('Gantt, a row with no bar on the screen', () => {
	const far = [task(1, '2026-03-02', '2026-03-04'), task(2, '2026-08-03', '2026-08-05')];
	const side = (id: number) => row(id).getAttribute('data-offscreen');

	it('tells where its bars are, and a press on the name brings them into view', async () => {
		const { read } = await show({ tasks: far });
		await ready();
		const chart = get('chart');
		await expect.poll(() => side(2), { timeout: 3000 }).toBe('after');
		expect(side(1)).toBeNull();
		expect(name(2).getAttribute('data-offscreen')).toBe('after');

		name(2).click();
		await expect.poll(() => side(2), { timeout: 3000 }).toBeNull();
		// The bar is on the screen from its first pixel: the slide goes on after that.
		const box = chart.getBoundingClientRect();
		await expect
			.poll(() => bar(2).getBoundingClientRect().right, { timeout: 3000 })
			.toBeLessThanOrEqual(box.right);
		await expect.poll(() => side(1), { timeout: 3000 }).toBe('before');
		expect(read().tasks).toHaveLength(2);

		name(1).click();
		await expect.poll(() => side(1), { timeout: 3000 }).toBeNull();
	});

	it('moves at once when the key is Enter', async () => {
		await show({ tasks: far });
		await ready();
		await expect.poll(() => side(2), { timeout: 3000 }).toBe('after');
		name(2).focus();
		await userEvent.keyboard('{Enter}');
		// One frame at the most: the move of a key has no animation.
		await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
		expect(side(2)).toBeNull();
	});
});

describe('Gantt, the name of a group in the header', () => {
	it('stays whole at the start of its group, and the end of the group cuts it', async () => {
		await show({ tasks: [task(1, '2026-02-10', '2026-04-20')], scale: 'day' });
		await ready();
		const chart = get('chart');
		const label = document.querySelector<HTMLElement>('[data-gantt-label-header]')!;
		const edge = label.getBoundingClientRect().right;
		const groups = Array.from(document.querySelectorAll<HTMLElement>('[data-gantt-group]'));
		const february = groups.find((node) => node.textContent?.includes('February'))!;
		const unit = (document.querySelector('[data-gantt-unit]') as HTMLElement).offsetWidth;
		// The end of February is 20px at the right of the names.
		const end = february.getBoundingClientRect().right - chart.getBoundingClientRect().left;
		chart.scrollLeft += end - label.offsetWidth - 20 - unit * 0;
		await new Promise((resolve) => setTimeout(resolve, 100));
		const text = february.querySelector('span')!.getBoundingClientRect();
		expect(text.left).toBeGreaterThanOrEqual(edge - 1);
		expect(february.textContent?.trim().startsWith('February')).toBe(true);
	});
});

describe('Gantt, the end of the dates', () => {
	const axis = () => get('chart').querySelector<HTMLElement>('[role="columnheader"][aria-label]')!;
	const units = () => Array.from(get('chart').querySelectorAll<HTMLElement>('[data-gantt-unit]'));
	const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

	/** The room that the scroll has, and the room of the names and the dates. */
	const rooms = () => [get('chart').scrollWidth, 200 + parseFloat(axis().style.width)];

	/** The pixels that the parts of the time scale and of the columns go past the dates. */
	function outside() {
		const dates = axis().getBoundingClientRect();
		const parts = get('chart').querySelectorAll(
			'[data-gantt-group],[data-gantt-unit],[data-gantt-column]'
		);
		return Math.max(
			...Array.from(parts, (part) => {
				const box = part.getBoundingClientRect();
				return Math.max(dates.left - box.left, box.right - dates.right);
			})
		);
	}

	async function toEnd(dir: string) {
		get('chart').scrollLeft = dir === 'rtl' ? -1e7 : 1e7;
		await settle();
	}

	const cases = ['hour', 'day', 'week', 'month', 'quarter', 'year'].flatMap((scale) => [
		[scale, 'ltr'],
		[scale, 'rtl']
	]);

	it.each(cases)('has no room past the last date (%s, %s)', async (scale, dir) => {
		await show({ tasks: [task(1, '2026-03-02', '2026-04-20')], scale, dir });
		await ready();
		await toEnd(dir);
		const [scroll, dates] = rooms();
		expect(Math.abs(scroll - dates)).toBeLessThanOrEqual(1);
		expect(outside()).toBeLessThan(1);
		// The names stay, and the last date is at the end of the screen.
		const chart = get('chart').getBoundingClientRect();
		const names = get('chart').querySelector('[data-gantt-label-header]')!.getBoundingClientRect();
		const side = dir === 'rtl' ? 'right' : 'left';
		expect(Math.abs(names[side] - chart[side])).toBeLessThan(1);
		expect(units().length).toBeGreaterThan(0);
	});

	it.each(cases)('cuts the units at your two dates (%s, %s)', async (scale, dir) => {
		const dates = { start: '2026-03-11', end: '2026-05-12' };
		// The second task goes past your last date: it must not give the chart more room.
		const tasks = [task(1, '2026-03-11', '2026-03-20'), task(2, '2026-05-01', '2026-08-01')];
		await show({ ...dates, tasks, scale, dir });
		await ready();
		expect(outside()).toBeLessThan(1);
		await toEnd(dir);
		expect(outside()).toBeLessThan(1);
		const [scroll, room] = rooms();
		expect(Math.abs(scroll - room)).toBeLessThanOrEqual(1);
	});

	// The chart of the second task ends one day into April, when no more dates are added.
	it.each([
		['2026-04-20', 'ltr'],
		['2026-04-20', 'rtl'],
		['2026-03-30', 'ltr'],
		['2026-03-30', 'rtl']
	])('keeps the name of the last month whole, up to %s (%s)', async (end, dir) => {
		await show({ tasks: [task(1, '2026-02-02', end)], dir });
		await ready();
		await toEnd(dir);
		const groups = Array.from(get('chart').querySelectorAll<HTMLElement>('[data-gantt-group]'));
		const april = groups.find((node) => node.textContent?.includes('April'))!;
		const text = april.querySelector('span')!;
		const range = document.createRange();
		range.selectNodeContents(text);
		const name = range.getBoundingClientRect();
		const box = april.getBoundingClientRect();
		expect(name.left).toBeGreaterThanOrEqual(box.left - 1);
		expect(name.right).toBeLessThanOrEqual(box.right + 1);
	});

	it('has room to open at your date, with its columns to the end of the screen', async () => {
		await show({ tasks: TASKS, defaultDate: '2026-04-01' });
		// The bars are before that date: none of them is in the document.
		await expect
			.poll(() => document.querySelector('[data-gantt-unit="2026-04-01"]'))
			.not.toBeNull();
		await settle();
		const names = get('chart').querySelector('[data-gantt-label-header]')!.getBoundingClientRect();
		const first = document.querySelector('[data-gantt-unit="2026-04-01"]')!;
		expect(first.getBoundingClientRect().left).toBeCloseTo(names.right, 0);
		const [scroll, dates] = rooms();
		expect(Math.abs(scroll - dates)).toBeLessThanOrEqual(1);
		expect(outside()).toBeLessThan(1);
	});

	it('keeps the dates that it had while a drag moves the start of the chart', async () => {
		await show({ tasks: TASKS });
		await ready();
		const last = () => units().at(-1)!.dataset.ganttUnit;
		const before = last();
		drag(bar(1), -200, 0, { drop: false });
		await expect.poll(() => preview()).not.toBeNull();
		await settle();
		expect(last()! >= before!).toBe(true);
		window.dispatchEvent(pointer('pointerup', 0, 0));
	});

	it('has no room for the label of the current time past the last date', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-03-31T23:30:00Z'));
		await show({ tasks: TASKS, end: '2026-03-31', chart: { nowLabel: true } });
		await expect.poll(() => document.querySelector('[data-gantt-now-label]')).not.toBeNull();
		await toEnd('ltr');
		const [scroll, dates] = rooms();
		expect(Math.abs(scroll - dates)).toBeLessThanOrEqual(1);
		vi.useRealTimers();
	});
});

describe('Gantt, the title of a bar that is cut', () => {
	it('stays in view at the right of the names', async () => {
		await show({ tasks: [task(1, '2026-03-02', '2026-03-20')] });
		await ready();
		const chart = get('chart');
		const names = 200;
		// The start of the bar goes under the names.
		chart.scrollLeft +=
			bar(1).getBoundingClientRect().left - chart.getBoundingClientRect().left - names + 120;
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(bar(1).getBoundingClientRect().left).toBeLessThan(
			chart.getBoundingClientRect().left + names - 100
		);
		const title = bar(1).querySelector<HTMLElement>('[data-gantt-bar-title]')!;
		expect(title.getBoundingClientRect().left).toBeGreaterThanOrEqual(
			chart.getBoundingClientRect().left + names - 1
		);
	});
});

describe('Gantt, the edges of a narrow bar', () => {
	it.each(['quarter', 'year'])(
		'gives no edges to a bar under 24 px, and the middle moves it, with the %s scale',
		async (scale) => {
			const { read } = await show({ tasks: TASKS, scale });
			await ready();
			expect(bar(1).getBoundingClientRect().width).toBeLessThan(24);
			expect(bar(1).querySelector('[data-gantt-resize]')).toBeNull();
			const box = bar(1).getBoundingClientRect();
			const x = box.left + box.width / 2;
			const y = box.top + box.height / 2;
			bar(1).dispatchEvent(pointer('pointerdown', x, y));
			window.dispatchEvent(pointer('pointermove', x + 39, y));
			window.dispatchEvent(pointer('pointerup', x + 39, y));
			await expect.poll(() => read().tasks[1].start).not.toBe('2026-03-02');
			const { start, end } = read().tasks[1];
			expect(Date.parse(end!) - Date.parse(start!)).toBe(2 * 86_400_000);
		}
	);

	it('keeps half of a bar for the move: each edge is a quarter of it at the most', async () => {
		await show({ tasks: [task(1, '2026-03-02', '2026-03-03')], scale: 'week' });
		await ready();
		const width = bar(1).getBoundingClientRect().width;
		expect(width).toBeGreaterThanOrEqual(24);
		await hover(bar(1));
		for (const side of ['start', 'end']) {
			const edge = bar(1).querySelector<HTMLElement>(`[data-gantt-resize="${side}"]`)!;
			expect(edge.getBoundingClientRect().width).toBeLessThanOrEqual(width / 4 + 0.01);
		}
	});
});

describe('Gantt, direction changed after the mount', () => {
	const turn = () => get('chart').closest('[dir]')!.setAttribute('dir', 'rtl');

	it('reads the direction when a drag starts', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		turn();
		drag(bar(1), -40);
		await expect.poll(() => read().tasks[1].start).toBe('2026-03-03');
	});

	it('reads the direction when the keys pick a task up', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		turn();
		bar(1).focus();
		await userEvent.keyboard(' {ArrowLeft} ');
		await expect.poll(() => read().tasks[1].start).toBe('2026-03-03');
	});
});

describe('Gantt life', () => {
	it('stops a drag and its listeners when it leaves the page', async () => {
		const onTaskChange = vi.fn();
		const screen = await render(GanttTest, { props: { tasks: TASKS, onTaskChange } } as never);
		await ready();
		drag(bar(1), 80, 0, { drop: false });
		screen.unmount();
		window.dispatchEvent(pointer('pointerup', 0, 0));
		expect(onTaskChange).not.toHaveBeenCalled();
		expect(document.querySelector('[data-gantt-root]')).toBeNull();
	});
});

describe('Gantt sizes in CSS', () => {
	const sizes = (row: string, height: string) => ({
		style:
			'height:400px;--gantt-label-width:200px;' +
			`--gantt-row-height:${row};--gantt-bar-height:${height}`
	});
	const many = Array.from({ length: 5000 }, (_, id) => task(id, '2026-03-02', '2026-03-04'));
	/** The row at the top of the screen, under the header. */
	const topRow = () => {
		const box = get('chart').getBoundingClientRect();
		const header = document.querySelector<HTMLElement>('[data-gantt-header]')!.offsetHeight;
		return document
			.elementFromPoint(box.left + 10, box.top + header + 2)
			?.closest('[data-gantt-row]')
			?.getAttribute('data-gantt-row');
	};
	const frames = () => new Promise((resolve) => setTimeout(resolve, 80));

	it('puts the bars and the rows by your sizes', async () => {
		await show({ tasks: TASKS, chart: sizes('2rem', '10px') });
		await ready();
		expect(row(2).offsetHeight).toBe(32);
		const box = row(2).getBoundingClientRect();
		expect(box.top - row('a').getBoundingClientRect().top).toBeCloseTo(64, 0);
		const inner = bar(2).getBoundingClientRect();
		expect(inner.height).toBeCloseTo(10, 0);
		expect(inner.top - box.top).toBeCloseTo(11, 0);
		const [point, unit] = [bar(3), '[data-gantt-unit="2026-03-09"]'].map((node) =>
			(typeof node === 'string' ? document.querySelector(node)! : node).getBoundingClientRect()
		);
		expect(point.width).toBeCloseTo(10, 0);
		expect(point.left + 5).toBeCloseTo(unit.left + unit.width / 2, 0);
	});

	it('takes a different height for the bar of a group', async () => {
		await show({ tasks: TASKS, chart: { style: 'height:400px;--gantt-summary-height:6px' } });
		await ready();
		expect(bar('a').offsetHeight).toBe(6);
		expect(bar(1).offsetHeight).toBe(24);
		const [group, line] = [bar('a'), row('a')].map((node) => node.getBoundingClientRect());
		expect(group.top + 3).toBeCloseTo(line.top + line.height / 2, 0);
	});

	it('takes a size for one bar', async () => {
		await show({ tasks: TASKS, custom: true });
		await ready();
		const before = bar(1).getBoundingClientRect();
		bar(1).style.setProperty('--gantt-bar-height', '10px');
		const after = bar(1).getBoundingClientRect();
		expect(after.height).toBe(10);
		expect(after.top + after.height / 2).toBeCloseTo(before.top + before.height / 2, 0);
	});

	it.each([
		['before the page tells the new scroll', false],
		['after it', true]
	])('keeps the row at the top when the density changes, %s', async (_, first) => {
		await show({ tasks: many });
		await ready();
		const chart = get('chart');
		chart.scrollTop = 40 * 3000;
		await expect.poll(topRow).toBe('3000');
		for (const height of [20, 64, 33.5]) {
			chart.style.setProperty('--gantt-row-height', `${height}px`);
			if (first) {
				// A script that reads the layout: the page cuts the scroll at its new end.
				void chart.scrollHeight;
				chart.dispatchEvent(new Event('scroll'));
			}
			// The chart takes the new height after the page has it: the scroll moves then.
			await expect.poll(topRow).toBe('3000');
			expect(row(3000).getBoundingClientRect().height).toBeCloseTo(height, 0);
			// The rows go to the end of the screen.
			await expect.poll(() => row(3000 + Math.floor(330 / height))).toBeTruthy();
		}
	});

	it('follows a media query', async () => {
		const sheet = document.createElement('style');
		sheet.textContent =
			':root{--gantt-row-height:30px}@media (min-width:900px){:root{--gantt-row-height:50px}}';
		document.head.append(sheet);
		await page.viewport(600, 700);
		try {
			await show({ tasks: many });
			await ready();
			get('chart').scrollTop = 30 * 1000;
			await expect.poll(topRow).toBe('1000');
			await page.viewport(1000, 700);
			await expect.poll(() => row(1000)?.offsetHeight).toBe(50);
			await expect.poll(topRow).toBe('1000');
		} finally {
			sheet.remove();
			await page.viewport(414, 896);
		}
	});

	it('reads no layout during a scroll', async () => {
		await show({ tasks: many });
		await ready();
		await frames();
		const spies = [
			vi.spyOn(window, 'getComputedStyle'),
			vi.spyOn(Element.prototype, 'getBoundingClientRect'),
			vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get'),
			vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get'),
			vi.spyOn(Element.prototype, 'clientHeight', 'get')
		];
		get('chart').scrollTop = 4000;
		await frames();
		const calls = spies.map((spy) => spy.mock.calls.length);
		spies.forEach((spy) => spy.mockRestore());
		expect(calls).toEqual([0, 0, 0, 0, 0]);
		expect(topRow()).toBe('100');
	});

	it('draws a line from the middle of a bar to the middle of the other', async () => {
		await show({
			tasks: TASKS,
			dependencies: [{ from: 1, to: 2 }],
			chart: sizes('56px', '14px')
		});
		await ready();
		await frames();
		const path = document.querySelector<SVGPathElement>('[data-gantt-link]')!;
		const start = path.getPointAtLength(0).matrixTransform(path.getScreenCTM()!);
		const box = bar(1).getBoundingClientRect();
		expect(start.y).toBeCloseTo(box.top + box.height / 2, 0);
		expect(start.x).toBeCloseTo(box.right, 0);
	});

	it('finds the row under the pointer', async () => {
		const onTaskChange = vi.fn();
		await show({
			tasks: [task(1, '2026-03-02', '2026-03-03', { rowId: 'x' })],
			rows: [{ id: 'x' }, { id: 'y' }, { id: 'z' }],
			chart: sizes('24px', '16px'),
			onTaskChange
		});
		await ready();
		await frames();
		drag(bar(1), 0, 48);
		expect(onTaskChange.mock.calls[0][0]).toMatchObject({ rowId: 'z' });
	});
});

describe('Gantt: the mark of a drop', () => {
	const styles = document.createElement('style');
	styles.textContent =
		'@keyframes land{from{opacity:0}}[data-dropped]{animation:land 300ms linear paused}';
	const dropped = () => document.querySelectorAll('[data-dropped]').length;
	const finish = () => document.getAnimations().forEach((animation) => animation.finish());

	beforeEach(() => document.head.append(styles));
	afterEach(() => styles.remove());

	it('stays on the bar until its animation ends', async () => {
		await show({ tasks: TASKS });
		await ready();
		drag(bar(1), 85);
		await expect.poll(() => bar(1).dataset.dropped).toBe('true');
		await new Promise((resolve) => setTimeout(resolve, 60));
		expect(dropped()).toBe(1);
		finish();
		await expect.poll(dropped).toBe(0);
	});

	it('is for a drop with the keyboard too, and goes at the next pick up', async () => {
		await show({ tasks: TASKS });
		await ready();
		bar(1).focus();
		await userEvent.keyboard(' {ArrowRight} ');
		await expect.poll(dropped).toBe(1);
		await userEvent.keyboard(' ');
		await expect.poll(dropped).toBe(0);
		await userEvent.keyboard('{Escape}');
	});

	it.each([
		['refused', { onTaskChange: () => false }, 85],
		['on a bad place', { canChange: () => false }, 85],
		['at the same place', {}, 6]
	])('does not come for a drop that is %s', async (_, props, x) => {
		await show({ tasks: TASKS, ...props });
		await ready();
		drag(bar(1), x);
		await tick();
		expect(dropped()).toBe(0);
	});
});

describe('Gantt, the edges on demand', () => {
	const dayWidth = () =>
		document.querySelector<HTMLElement>('[data-gantt-unit]')!.getBoundingClientRect().width;
	const edgesOf = (node: HTMLElement) =>
		Array.from(
			node.querySelectorAll<HTMLElement>('[data-gantt-resize]'),
			(edge) => edge.dataset.ganttResize
		);
	const over = (node: HTMLElement, init: PointerEventInit = {}) => {
		node.dispatchEvent(pointer('pointerover', 0, 0, { buttons: 0, ...init }));
		flushSync();
	};
	const out = (node: HTMLElement, to: Element | null) =>
		node.dispatchEvent(
			new PointerEvent('pointerout', {
				bubbles: true,
				relatedTarget: to,
				pointerId: 1,
				pointerType: 'mouse'
			})
		);
	const sidePoint = (node: HTMLElement, side: 'start' | 'end') => {
		const { left, right, top, height } = node.getBoundingClientRect();
		return { x: side === 'end' ? right - 2 : left + 2, y: top + height / 2 };
	};

	it('builds no edge before the pointer comes, and builds them for one bar', async () => {
		await show({ tasks: TASKS });
		await ready();
		expect(document.querySelectorAll('[data-gantt-resize]')).toHaveLength(0);
		expect(bar(1).dataset.resizable).toBe('true');
		expect(bar(3).dataset.resizable).toBeUndefined();
		over(bar(1));
		expect(edgesOf(bar(1))).toEqual(['start', 'end']);
		out(bar(1), bar(2));
		over(bar(2));
		expect(edgesOf(bar(1))).toEqual([]);
		expect(edgesOf(bar(2))).toEqual(['start', 'end']);
		out(bar(2), bar(2).querySelector('[data-gantt-bar-title]'));
		flushSync();
		expect(edgesOf(bar(2))).toEqual(['start', 'end']);
		out(bar(2), document.body);
		flushSync();
		expect(edgesOf(bar(2))).toEqual([]);
	});

	it('gives the edges to a pen that hovers, and not to a finger or to a pen that touches', async () => {
		await show({ tasks: TASKS });
		await ready();
		over(bar(1), { pointerType: 'touch' });
		expect(edgesOf(bar(1))).toEqual([]);
		over(bar(1), { pointerType: 'pen', buttons: 1 });
		expect(edgesOf(bar(1))).toEqual([]);
		over(bar(1), { pointerType: 'pen' });
		expect(edgesOf(bar(1))).toEqual(['start', 'end']);
		expect(bar(1).querySelector<HTMLElement>('[data-gantt-resize]')!.style.touchAction).toBe(
			'none'
		);
	});

	it.each(['end', 'start'] as const)(
		'resizes with a press on the %s edge that comes before the pointer came over the bar',
		async (side) => {
			const { read } = await show({ tasks: TASKS });
			await ready();
			expect(edgesOf(bar(1))).toEqual([]);
			const from = sidePoint(bar(1), side);
			const shift = (side === 'end' ? 1 : -1) * dayWidth();
			bar(1).dispatchEvent(pointer('pointerdown', from.x, from.y));
			window.dispatchEvent(pointer('pointermove', from.x + shift / 2, from.y));
			window.dispatchEvent(pointer('pointermove', from.x + shift, from.y));
			await expect.poll(() => get('root').dataset.dragging).toBe('resize');
			window.dispatchEvent(pointer('pointerup', from.x + shift, from.y));
			await expect
				.poll(() => read().tasks[1][side])
				.toBe(side === 'end' ? '2026-03-05' : '2026-03-01');
		}
	);

	it('moves the bar with a press in the middle that comes before the pointer', async () => {
		await show({ tasks: TASKS });
		await ready();
		drag(bar(1), 40, 0, { drop: false });
		await expect.poll(() => get('root').dataset.dragging).toBe('move');
		window.dispatchEvent(pointer('pointercancel', 0, 0));
	});

	it('keeps the edges while a resize runs outside of the bar, and drops them at the end', async () => {
		await show({ tasks: TASKS });
		await ready();
		over(bar(1));
		const from = sidePoint(bar(1), 'end');
		bar(1)
			.querySelector('[data-gantt-resize="end"]')!
			.dispatchEvent(pointer('pointerdown', from.x, from.y));
		window.dispatchEvent(pointer('pointermove', from.x + 10, from.y));
		window.dispatchEvent(pointer('pointermove', from.x + 60, from.y));
		out(bar(1), document.body);
		flushSync();
		await expect.poll(() => get('root').dataset.dragging).toBe('resize');
		expect(edgesOf(bar(1))).toEqual(['start', 'end']);
		window.dispatchEvent(pointer('pointerup', from.x + 60, from.y));
		await tick();
		flushSync();
		expect(edgesOf(bar(1))).toEqual([]);
	});

	it('takes a pen that did not hover as a finger: a tap selects the bar, and then the edges come', async () => {
		await show({ tasks: TASKS });
		await ready();
		const pen = { pointerType: 'pen', buttons: 1 };
		const { x, y } = sidePoint(bar(1), 'end');
		bar(1).dispatchEvent(pointer('pointerdown', x, y, pen));
		window.dispatchEvent(pointer('pointerup', x, y, { ...pen, buttons: 0 }));
		bar(1).click();
		await expect.poll(() => bar(1).dataset.handlesActive).toBe('true');
		expect(edgesOf(bar(1))).toEqual(['start', 'end']);
	});

	it('resizes with a real mouse: it comes over the edge, presses, moves and lets go', async () => {
		const { read } = await show({ tasks: TASKS });
		await ready();
		const { width, height } = bar(1).getBoundingClientRect();
		const target = bar(2);
		await userEvent.dragAndDrop(bar(1), target, {
			sourcePosition: { x: width - 2, y: height / 2 },
			targetPosition: { x: 70, y: height / 2 }
		});
		await expect.poll(() => read().tasks[1].end).not.toBe('2026-03-04');
		expect(read().tasks[1].start).toBe('2026-03-02');
	});
});

describe('Gantt, the text of a time', () => {
	it('formats the dates of a task once, not again at each change of scale', async () => {
		const tasks = Array.from({ length: 6 }, (_, id) =>
			task(id + 1, `2026-03-0${id + 1}`, `2026-03-0${id + 3}`)
		);
		const { setScale } = await show({ tasks });
		await ready();
		const format = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatRange');
		setScale('week');
		await expect.poll(() => document.querySelector('[data-gantt-unit]')!.textContent).not.toBe('');
		await tick();
		setScale('day');
		await tick();
		await tick();
		expect(format).not.toHaveBeenCalled();
		expect(bar(1).getAttribute('aria-label')).toMatch(/^Task 1, Mar 1\s–\s3, 2026/);
	});

	it('formats a task again when its dates change', async () => {
		const { setTasks } = await show({
			tasks: [task(1, '2026-03-02', '2026-03-04')],
			locale: 'en-US'
		});
		await ready();
		expect(bar(1).getAttribute('aria-label')).toMatch(/Mar 2/);
		setTasks([task(1, '2026-03-02', '2026-03-05')]);
		await expect.poll(() => bar(1).getAttribute('aria-label')).toMatch(/Mar 2\s–\s5/);
	});
});

describe('Gantt, the end of a drag', () => {
	const own = { pointerId: 7 };
	const DAY = 40;

	const centerOf = (node: Element) => {
		const box = node.getBoundingClientRect();
		return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
	};

	/** Presses the middle of a node and takes the pointer to a point, as a hand does. */
	function carry(node: HTMLElement, x: number, y?: number, from = centerOf(node)) {
		node.dispatchEvent(pointer('pointerdown', from.x, from.y, own));
		window.dispatchEvent(pointer('pointermove', from.x + 8, from.y, own));
		window.dispatchEvent(pointer('pointermove', x, y ?? from.y, own));
		flushSync();
	}

	function release(x = 0, y = 0) {
		window.dispatchEvent(pointer('pointerup', x, y, own));
		flushSync();
	}

	it('does nothing with the release after Escape: no change and no press', async () => {
		const onTaskPress = vi.fn();
		const onTaskChange = vi.fn();
		await show({ tasks: TASKS, onTaskPress, onTaskChange });
		await ready();
		const end = async () => {
			await hover(bar(1));
			return bar(1).querySelector<HTMLElement>('[data-gantt-resize="end"]')!;
		};
		for (const find of [async () => bar(1), end]) {
			const source = await find();
			const { x, y } = centerOf(source);
			carry(source, x + 2 * DAY);
			expect(preview()).not.toBeNull();
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
			flushSync();
			expect(preview()).toBeNull();
			window.dispatchEvent(pointer('pointermove', x, y, own));
			flushSync();
			expect(preview()).toBeNull();
			release(x, y);
			// The browser clicks the element that both ends of the press are in.
			bar(1).dispatchEvent(pointer('click', x, y, { ...own, detail: 1 }));
			await new Promise((resolve) => setTimeout(resolve, 5));
		}
		expect(onTaskChange).not.toHaveBeenCalled();
		expect(onTaskPress).not.toHaveBeenCalled();
		bar(1).click();
		expect(onTaskPress).toHaveBeenCalledOnce();
	});

	it('changes nothing for a release far outside the chart, and shows it before', async () => {
		const onTaskChange = vi.fn();
		await show({ tasks: TASKS, onTaskChange });
		await ready();
		const chart = get('chart').getBoundingClientRect();
		const { x, y } = centerOf(bar(1));
		for (const [toX, toY] of [
			[chart.left - 200, y],
			[chart.right + 200, y],
			[x + DAY, chart.top - 200],
			[x + DAY, chart.bottom + 200]
		]) {
			carry(bar(1), toX, toY);
			expect(preview()!.dataset.invalid).toBe('true');
			// The way back makes the place good again.
			window.dispatchEvent(pointer('pointermove', x + DAY, y, own));
			flushSync();
			expect(preview()!.dataset.invalid).toBeUndefined();
			window.dispatchEvent(pointer('pointermove', toX, toY, own));
			release(toX, toY);
			await new Promise((resolve) => setTimeout(resolve, 5));
			expect(preview()).toBeNull();
		}
		expect(onTaskChange).not.toHaveBeenCalled();
	});

	it.each(['ltr', 'rtl'])(
		'gives the date at the side of the screen for a release just past it (%s)',
		async (dir) => {
			const saved: (string | undefined)[] = [];
			const onTaskChange = (change: GanttTaskChange) => {
				saved.push(change.start);
				return false;
			};
			await show({ tasks: TASKS, onTaskChange, dir });
			await ready();
			const chart = get('chart').getBoundingClientRect();
			const [end, toEnd] = dir === 'rtl' ? [chart.left, -1] : [chart.right, 1];
			// A bar of two days: its middle is at the start of a day, far from a rounding.
			for (const past of [-2, 60]) {
				carry(bar(2), end + past * toEnd);
				release();
				await new Promise((resolve) => setTimeout(resolve, 20));
			}
			expect(saved).toHaveLength(2);
			expect(saved[1]).toBe(saved[0]);
		}
	);

	it.each(['ltr', 'rtl'])(
		'brings into view a bar that a drop leaves under the names (%s)',
		async (dir) => {
			const tasks = [
				task(1, '2026-03-02', '2026-03-04'),
				task(2, '2026-03-10', '2026-03-11'),
				task(3, '2026-06-30')
			];
			const { read } = await show({ tasks, dir });
			await ready();
			const sign = dir === 'rtl' ? -1 : 1;
			get('chart').scrollLeft = 200 * sign;
			await tick();
			const names = () => name(1).getBoundingClientRect();
			const edge = () => (dir === 'rtl' ? names().left : names().right);
			// The pointer stops over the names, short of the zone that scrolls.
			const to = edge() - DAY * sign;
			const { x, y } = centerOf(bar(2));
			carry(bar(2), to, y, { x, y });
			release(to);
			await expect.poll(() => read().tasks[1].start).not.toBe('2026-03-10');
			await expect
				.poll(() => {
					const box = bar(2).getBoundingClientRect();
					return ((dir === 'rtl' ? box.right : box.left) - edge()) * sign;
				})
				.toBeGreaterThanOrEqual(0);
		}
	);

	it.each([
		['ltr', 'mouse'],
		['ltr', 'touch'],
		['rtl', 'mouse']
	])(
		'stays where it is for a move of a long bar that stays on the screen (%s, %s)',
		async (dir, pointerType) => {
			const { read } = await show({ tasks: [task(1, '2026-03-02', '2026-06-01')], dir });
			await ready();
			const chart = get('chart');
			const sign = dir === 'rtl' ? -1 : 1;
			chart.scrollLeft = 900 * sign;
			await tick();
			// A scaled screen rounds a scroll: the value that the chart took.
			const before = chart.scrollLeft;
			const box = chart.getBoundingClientRect();
			const at = { x: box.left + box.width / 2, y: centerOf(bar(1)).y };
			const init = { ...own, pointerType };
			bar(1).dispatchEvent(pointer('pointerdown', at.x, at.y, init));
			if (pointerType === 'touch') await expect.poll(() => bar(1).dataset.dragging).toBe('true');
			window.dispatchEvent(pointer('pointermove', at.x + 56 * sign, at.y, init));
			window.dispatchEvent(pointer('pointerup', at.x + 56 * sign, at.y, init));
			flushSync();
			await expect.poll(() => read().tasks[0].start).toBe('2026-03-03');
			await new Promise((resolve) => setTimeout(resolve, 30));
			expect(chart.scrollLeft).toBe(before);
		}
	);

	it.each([
		['start', '2026-03-02', '2026-06-01', 0],
		['end', '2026-03-02', '2026-06-01', 3200]
	] as const)(
		'stays where it is for a resize of the %s that stays on the screen',
		async (side, start, end, scroll) => {
			const { read } = await show({ tasks: [task(1, start, end), task(2, '2026-07-01')] });
			await ready();
			const chart = get('chart');
			chart.scrollLeft = scroll;
			await tick();
			const before = chart.scrollLeft;
			await hover(bar(1));
			const edge = bar(1).querySelector<HTMLElement>(`[data-gantt-resize="${side}"]`)!;
			const { x, y } = centerOf(edge);
			carry(edge, x + (side === 'start' ? 2 : -2) * DAY, y);
			release();
			await expect.poll(() => read().tasks[0][side]).not.toBe(side === 'start' ? start : end);
			await new Promise((resolve) => setTimeout(resolve, 30));
			expect(chart.scrollLeft).toBe(before);
		}
	);

	it('brings the side of a resize that goes under the names into view, and no more', async () => {
		const { read } = await show({ tasks: [task(1, '2026-03-10', '2026-06-01')] });
		await ready();
		const chart = get('chart');
		chart.scrollLeft = 200;
		await tick();
		await hover(bar(1));
		const edge = bar(1).querySelector<HTMLElement>('[data-gantt-resize="start"]')!;
		const names = name(1).getBoundingClientRect().right;
		const { x, y } = centerOf(edge);
		// The pointer stops over the names, short of the zone that scrolls.
		carry(edge, names - 2 * DAY, y, { x, y });
		release();
		await expect.poll(() => read().tasks[0].start).not.toBe('2026-03-10');
		await expect.poll(() => Math.round(bar(1).getBoundingClientRect().left - names)).toBe(16);
	});

	it.each([
		['a new line', '2026-03-30', 40],
		['a line that is on the screen', '2026-04-01', 0]
	])('does not go to the top of a tall row after a drop on %s', async (_, day, most) => {
		const tasks = [
			task('b', day, day, { rowId: 'B' }),
			// Each one ends a day before the one above it: only the last line is free on April 2.
			// Not more rows: the scroll to the end takes its time on a busy machine.
			...Array.from({ length: 15 }, (_, at) =>
				task(at, '2026-03-02', `2026-04-${String(15 - at).padStart(2, '0')}`, { rowId: 'C' })
			)
		];
		const rows = ['A', 'B', 'C'].map((id) => ({ id, title: id }));
		const chartProps = { style: 'height:160px;--gantt-label-width:200px' };
		const { read } = await show({ tasks, rows, chart: chartProps, defaultDate: '2026-03-30' });
		await ready();
		const chart = get('chart');
		const box = chart.getBoundingClientRect();
		const { x, y } = centerOf(bar('b'));
		const low = box.top + chart.clientHeight - 2;
		bar('b').dispatchEvent(pointer('pointerdown', x, y, own));
		// As a press of a mouse does.
		bar('b').focus();
		window.dispatchEvent(pointer('pointermove', x, y + 8, own));
		window.dispatchEvent(pointer('pointermove', x, low, own));
		const deepest = () => chart.scrollHeight - chart.clientHeight;
		await expect.poll(() => deepest() - chart.scrollTop, { timeout: 8000 }).toBeLessThan(1);
		window.dispatchEvent(pointer('pointermove', x + 48, low, own));
		flushSync();
		const before = chart.scrollTop;
		release(x + 48, low);
		await expect.poll(() => read().tasks[0].rowId).toBe('C');
		await new Promise((resolve) => setTimeout(resolve, 50));
		// `before` can be part of a pixel short of the end, as the poll above allows.
		expect(Math.abs(chart.scrollTop - before)).toBeLessThan(most + 1);
		const place = bar('b').getBoundingClientRect();
		const header = document.querySelector('[data-gantt-header]')!.getBoundingClientRect();
		expect(place.top).toBeGreaterThanOrEqual(header.bottom);
		expect(place.bottom).toBeLessThanOrEqual(box.top + chart.clientHeight);
		expect(document.activeElement).toBe(bar('b'));
	});
});

describe('Gantt, a zoom out and in', () => {
	const long = [task(1, '2026-01-05'), task(2, '2026-03-05'), task(3, '2026-12-20')];
	const zoom = async (read: () => Read, id: string, times: number) => {
		for (let at = 0; at < times; at++) {
			const before = read().scale;
			get(id).click();
			await expect.poll(() => read().scale).not.toBe(before);
			await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
		}
	};

	it.each([
		['the start of the chart', 0],
		['a place in the middle', 2345],
		['the end of the chart', 1e6]
	])('comes back to the same middle date at %s', async (_, at) => {
		const { read } = await show({ tasks: long });
		await ready();
		const chart = get('chart');
		chart.scrollLeft = at;
		await tick();
		await new Promise((resolve) => setTimeout(resolve, 50));
		const before = chart.scrollLeft;
		for (let times = 0; times < 2; times++) {
			await zoom(read, 'zoom-out', 4);
			await zoom(read, 'zoom-in', 4);
		}
		expect(Math.abs(chart.scrollLeft - before)).toBeLessThanOrEqual(1);
	});
});

describe('Gantt, the focus when the chart changes', () => {
	const focused = () => document.activeElement as HTMLElement;

	it('goes to the row that takes the place of a deleted task', async () => {
		const { setTasks } = await show({ tasks: TASKS });
		await ready();
		bar(2).focus();
		setTasks(TASKS.filter((item) => item.id !== 2));
		await expect.poll(() => focused()).toBe(name(3));
		await userEvent.keyboard('{ArrowUp}');
		expect(focused()).toBe(name(1));
	});

	it('stays in the row of a deleted task in a chart with rows', async () => {
		const tasks = [
			task(1, '2026-03-02', '2026-03-04', { rowId: 'r1' }),
			task(2, '2026-03-09', '2026-03-10', { rowId: 'r1' })
		];
		const rows = [{ id: 'r1', title: 'Room' }];
		const { setTasks } = await show({ tasks, rows });
		await ready();
		bar(2).focus();
		setTasks([tasks[0]]);
		await expect.poll(() => focused()).toBe(name('r1'));
	});

	it('goes to the chart when its last task goes', async () => {
		const { setTasks } = await show({ tasks: [task(1, '2026-03-02')] });
		await ready();
		bar(1).focus();
		setTasks([]);
		await expect.poll(() => focused()).toBe(get('chart'));
	});

	it('stays on a task that new tasks move in the list', async () => {
		const tasks = [task(1, '2026-03-02'), task(2, '2026-03-03'), task(3, '2026-03-04')];
		const { setTasks } = await show({ tasks });
		await ready();
		for (const id of [1, 2, 3]) {
			bar(id).focus();
			setTasks([tasks[2], tasks[0], tasks[1]]);
			await expect.poll(rows).toEqual(['3', '1', '2']);
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(focused()).toBe(bar(id));
			setTasks(tasks);
			await expect.poll(rows).toEqual(['1', '2', '3']);
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(focused()).toBe(bar(id));
		}
	});

	it('goes to the group when it closes around the task', async () => {
		await show({ tasks: TASKS });
		await ready();
		bar(2).focus();
		row('a').querySelector<HTMLElement>('[data-gantt-toggle]')!.click();
		await expect.poll(() => focused()).toBe(name('a'));
	});

	it.each([true, false])(
		'follows a task that a key drop takes to a row, while a save waits (accepted: %s)',
		async (accepted) => {
			const rows = [
				{ id: 'r1', title: 'Room 1' },
				{ id: 'r2', title: 'Room 2' }
			];
			let answer!: (value: boolean) => void;
			const onTaskChange = () => new Promise<boolean>((resolve) => (answer = resolve));
			await show({
				tasks: [task(1, '2026-03-02', '2026-03-04', { rowId: 'r1' })],
				rows,
				onTaskChange
			});
			await ready();
			bar(1).focus();
			await userEvent.keyboard(' {ArrowDown}{Enter}');
			await expect.poll(() => bar(1).dataset.pending).toBe('true');
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(row('r2').contains(focused())).toBe(true);
			expect(focused()).toBe(bar(1));
			answer(accepted);
			await expect.poll(() => bar(1).dataset.pending).toBeUndefined();
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(row(accepted ? 'r2' : 'r1').contains(bar(1))).toBe(true);
			expect(focused()).toBe(bar(1));
		}
	);

	it('brings a bar that the keyboard comes back to out from under the names', async () => {
		const tasks = [task(1, '2026-03-02', '2026-03-12'), task(2, '2026-03-13', '2026-06-30')];
		await show({ tasks });
		await ready();
		const chart = get('chart');
		// The chart is one tab stop: the focus comes back to the bar from the button after it.
		bar(1).focus();
		get('after').focus();
		chart.scrollLeft = 200;
		await tick();
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(focused()).toBe(bar(1));
		await expect
			.poll(() => bar(1).getBoundingClientRect().left - name(1).getBoundingClientRect().right)
			.toBeGreaterThanOrEqual(0);
	});

	it.each([
		['covers the screen', 900],
		['ends at half of the screen', 3400]
	])('does not move for a wide bar that %s', async (_, scroll) => {
		await show({ tasks: [task(1, '2026-03-02', '2026-06-01'), task(2, '2026-07-01')] });
		await ready();
		const chart = get('chart');
		bar(1).focus();
		get('after').focus();
		chart.scrollLeft = scroll;
		await tick();
		const before = chart.scrollLeft;
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(focused()).toBe(bar(1));
		await new Promise((resolve) => setTimeout(resolve, 30));
		expect(chart.scrollLeft).toBe(before);
	});

	it('brings a wide bar that shows only a small part', async () => {
		await show({ tasks: [task(1, '2026-03-02', '2026-06-01'), task(2, '2026-07-01')] });
		await ready();
		const chart = get('chart');
		bar(1).focus();
		get('after').focus();
		chart.scrollLeft = 40 + 92 * 40 - 30;
		await tick();
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		// The least scroll: the side of the bar that is the nearest.
		const edge = chart.getBoundingClientRect().left + chart.clientWidth;
		await expect.poll(() => Math.round(edge - bar(1).getBoundingClientRect().right)).toBe(16);
	});

	const tall = [
		task('b', '2026-03-31', '2026-04-01', { rowId: 'B' }),
		...Array.from({ length: 30 }, (_, at) =>
			task(at, `2026-03-${String(at + 1).padStart(2, '0')}`, '2026-07-01', { rowId: 'C' })
		)
	];
	const tallChart = {
		tasks: tall,
		rows: ['B', 'C'].map((id) => ({ id, title: id })),
		defaultDate: '2026-03-31',
		chart: { style: 'height:160px;--gantt-label-width:200px' }
	};

	const onScreen = (node: Element) => {
		const chart = get('chart');
		const header = document.querySelector('[data-gantt-header]')!.getBoundingClientRect();
		const place = node.getBoundingClientRect();
		return (
			place.top >= header.bottom &&
			place.bottom <= chart.getBoundingClientRect().top + chart.clientHeight
		);
	};

	it('goes with the arrow keys to the line of a bar in a tall row, not to its top', async () => {
		await show(tallChart);
		await ready();
		bar('b').focus();
		const chart = get('chart');
		const left = chart.scrollLeft;
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => focused().dataset.taskId).toBe('29');
		await expect.poll(() => onScreen(focused())).toBe(true);
		// The bar covers the screen from there: no move along the dates.
		expect(chart.scrollLeft).toBe(left);
	});

	it('does not move for a Tab back to a bar of a tall row', async () => {
		await show(tallChart);
		await ready();
		const chart = get('chart');
		bar('b').focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => focused().dataset.taskId).toBe('29');
		get('after').focus();
		chart.scrollTop = chart.scrollHeight;
		await tick();
		const top = chart.scrollTop;
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(focused().dataset.taskId).toBe('29');
		await new Promise((resolve) => setTimeout(resolve, 30));
		expect(chart.scrollTop).toBe(top);
		expect(onScreen(focused())).toBe(true);
	});
});

describe('Gantt, the focus of a row that the scroll takes off the screen', () => {
	it('stays on the bar through a long scroll', async () => {
		await show({
			tasks: Array.from({ length: 500 }, (_, id) => task(id, '2026-03-02', '2026-03-04'))
		});
		await ready();
		bar(8).focus();
		for (const top of [40 * 300, 0, 40 * 6, 40 * 14, 40 * 499, 40 * 2]) {
			get('chart').scrollTop = top;
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(document.activeElement).toBe(bar(8));
		}
	});
});

describe('Gantt, what goes under the names', () => {
	it.each(['ltr', 'rtl'])(
		'draws no line under the names, also between two of them (%s)',
		async (dir) => {
			const tasks = [
				task(1, '2026-03-02', '2026-03-04'),
				task(2, '2026-03-05', '2026-06-30'),
				task(3, '2026-03-02', '2026-03-03')
			];
			await show({ tasks, dir, dependencies: [{ from: 2, to: 3 }] });
			await ready();
			get('chart').scrollLeft = dir === 'rtl' ? -300 : 300;
			await expect
				.poll(() => {
					const links = document.querySelector<SVGElement>('[data-gantt-links]')!;
					// The part of the box of the lines that shows, from the side of the start.
					const cut = /inset\(0px 0px 0px (\d+(?:\.\d+)?)px\)/.exec(
						getComputedStyle(links).clipPath
					)?.[1];
					const box = links.getBoundingClientRect();
					const names = name(1).getBoundingClientRect();
					return dir === 'rtl'
						? names.left - (box.right - Number(cut ?? 0))
						: box.left + Number(cut ?? 0) - names.right;
				})
				.toBeGreaterThanOrEqual(-0.5);
		}
	);
});

describe('Gantt, the handles of a short bar', () => {
	it('leaves a finger 24 px of the bar to move it', async () => {
		await show({
			tasks: [task(1, '2026-03-02'), task(2, '2026-03-05', '2026-03-12')],
			unitWidth: 28
		});
		await ready();
		const touch = { pointerType: 'touch' };
		for (const [id, body] of [
			[1, 24],
			// A third for each edge of a long bar.
			[2, 8 * 28 - 48]
		]) {
			const box = bar(id).getBoundingClientRect();
			const at = [box.left + box.width / 2, box.top + 5] as const;
			bar(id).dispatchEvent(pointer('pointerdown', ...at, touch));
			window.dispatchEvent(pointer('pointerup', ...at, touch));
			bar(id).click();
			await expect.poll(() => bar(id).dataset.handlesActive).toBe('true');
			const side = (edge: string) =>
				bar(id).querySelector(`[data-gantt-resize="${edge}"]`)!.getBoundingClientRect();
			expect(side('end').left - side('start').right).toBeCloseTo(body, 0);
			// Each edge stays wide enough to take.
			expect(side('start').width).toBeGreaterThanOrEqual(16);
		}
	});
});

describe('Gantt, what the keys and a drop keep on the screen', () => {
	const own = { pointerId: 7 };
	const edge = () => get('chart').getBoundingClientRect().left + get('chart').clientWidth;
	const shown = () => preview()!.getBoundingClientRect();
	const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));
	const long = [task(1, '2026-03-02', '2026-06-01'), task(2, '2026-07-01')];

	async function pickUp(tasks: GanttTask[], scroll: number) {
		await show({ tasks });
		await ready();
		get('chart').scrollLeft = scroll;
		await expect.poll(() => bar(1)).toBeTruthy();
		bar(1).focus();
		get('chart').scrollLeft = scroll;
		await tick();
		const before = get('chart').scrollLeft;
		await userEvent.keyboard(' ');
		await expect.poll(preview).not.toBeNull();
		await wait();
		return before;
	}

	it('brings the end that Shift and an arrow change, by the least scroll', async () => {
		await pickUp(long, 900);
		await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
		await expect.poll(() => Math.round((edge() - shown().right) / 4)).toBe(4);
	});

	it('does not move for Shift and an arrow when the end is on the screen', async () => {
		const before = await pickUp(long, 3200);
		await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
		await wait();
		expect(get('chart').scrollLeft).toBe(before);
	});

	it('does not move for a move of a wide bar that stays on the screen', async () => {
		const before = await pickUp(long, 900);
		await userEvent.keyboard('{ArrowRight}');
		await wait();
		expect(get('chart').scrollLeft).toBe(before);
	});

	it.each([
		['{PageUp}', 7200, 'end'],
		['{PageDown}', 3280, 'start']
	])('follows a wide bar that %s takes off the screen', async (key, scroll, side) => {
		const tasks = [
			task(1, '2026-06-01', '2026-09-01'),
			task(2, '2026-03-02'),
			task(3, '2026-12-01')
		];
		await pickUp(tasks, scroll);
		await userEvent.keyboard(key);
		// The nearest side comes in, at 16 pixels from its edge of the screen.
		const names = () => name(1).getBoundingClientRect().right;
		await expect
			.poll(() =>
				Math.round((side === 'end' ? edge() - shown().right : shown().left - names()) / 4)
			)
			.toBe(4);
	});

	const later = '{Shift>}{PageDown}{PageDown}{PageDown}{/Shift}';
	it.each([
		['ltr', 'a move, then a resize', ['{ArrowRight}', later]],
		['ltr', 'a resize, then a move', [later, '{ArrowRight}']],
		['rtl', 'a move, then a resize', ['{ArrowLeft}', later]],
		['rtl', 'a resize, then a move', [later, '{ArrowLeft}']]
	])('stays where the keys went after a key drop (%s, %s)', async (dir, _, keys) => {
		const tasks = [task(1, '2026-03-16', '2026-03-20'), task(2, '2026-07-01')];
		const { read } = await show({ tasks, dir });
		await ready();
		const chart = get('chart');
		bar(1).focus();
		const start = chart.scrollLeft;
		await userEvent.keyboard(' ');
		for (const key of keys) await userEvent.keyboard(key);
		await wait();
		const before = chart.scrollLeft;
		expect(before).not.toBe(start);
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => read().tasks[0].start).toBe('2026-03-17');
		await wait(50);
		expect(chart.scrollLeft).toBe(before);
	});

	it('stays where the keys went after a key drop to a different row', async () => {
		const tasks = [
			task(1, '2026-03-02', '2026-06-01', { rowId: 'A' }),
			task(2, '2026-07-01', '2026-07-01', { rowId: 'B' })
		];
		const rows = ['A', 'B'].map((id) => ({ id, title: id }));
		const { read } = await show({ tasks, rows, defaultDate: '2026-05-20' });
		await ready();
		const chart = get('chart');
		bar(1).focus();
		await userEvent.keyboard(' {ArrowDown}');
		// The end comes to the left until the bar is narrower than the screen: its start is off.
		await userEvent.keyboard(`{Shift>}${'{PageUp}'.repeat(12)}{/Shift}`);
		await wait();
		const before = chart.scrollLeft;
		expect(before).toBeGreaterThan(100);
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => read().tasks[0].rowId).toBe('B');
		await expect.poll(() => document.activeElement).toBe(bar(1));
		await wait(50);
		expect(chart.scrollLeft).toBe(before);
	});

	// A row of 30 lines, in a chart that shows two and a half.
	const lines = (row: string, first: Partial<GanttTask> = {}) =>
		Array.from({ length: 30 }, (_, at) =>
			task(at, '2026-03-02', '2026-04-20', { rowId: row, ...(at === 0 ? first : null) })
		);
	const two = (tasks: GanttTask[], order: string[]) => ({
		tasks,
		rows: order.map((id) => ({ id, title: id })),
		chart: { style: 'height:160px;--gantt-label-width:200px' },
		defaultDate: '2026-03-02'
	});

	const header = () => document.querySelector('[data-gantt-header]')!.getBoundingClientRect();
	const onScreen = (node: Element) => {
		const chart = get('chart');
		const place = node.getBoundingClientRect();
		return (
			place.top >= header().bottom - 1 &&
			place.bottom <= chart.getBoundingClientRect().top + chart.clientHeight + 1
		);
	};

	/** The pointer goes to a height in small steps, as a hand does. */
	function glide(x: number, from: number, to: number) {
		const step = Math.sign(to - from) * 4;
		for (let y = from + step; (to - y) * step > 0; y += step) {
			window.dispatchEvent(pointer('pointermove', x, y, own));
		}
		window.dispatchEvent(pointer('pointermove', x, to, own));
		flushSync();
	}

	it.each([
		['a new line', '2026-03-03', true],
		['a line that is on the screen', '2026-03-14', false]
	])('shows the line of a finger drop on %s of a tall row', async (_, day, moves) => {
		const tasks = [
			task('b', day, day, { rowId: 'B' }),
			// The first line is free after March 5.
			...lines('C', { start: '2026-03-01', end: '2026-03-05' })
		];
		const { read } = await show(two(tasks, ['B', 'C']));
		await ready();
		const chart = get('chart');
		const box = bar('b').getBoundingClientRect();
		const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
		const finger = { ...own, pointerType: 'touch' };
		bar('b').dispatchEvent(pointer('pointerdown', x, y, finger));
		await expect.poll(() => bar('b').dataset.dragging).toBe('true');
		window.dispatchEvent(pointer('pointermove', x, y + 40, finger));
		window.dispatchEvent(pointer('pointerup', x, y + 40, finger));
		await expect.poll(() => read().tasks[0].rowId).toBe('C');
		await expect.poll(() => onScreen(bar('b'))).toBe(true);
		await wait(50);
		expect(chart.scrollTop > 0).toBe(moves);
		// The least scroll: the line of the bar is the last one on the screen.
		if (moves) {
			const end = chart.getBoundingClientRect().top + chart.clientHeight;
			expect(Math.round(end - bar('b').getBoundingClientRect().bottom)).toBe(8);
		}
	});

	const under = [task('b', '2026-03-03', '2026-03-04', { rowId: 'B' }), ...lines('T')];
	const atBottom = async () => {
		await show({ ...two(under, ['T', 'B']), dependencies: [{ from: 'b', to: 29 }] });
		await ready();
		const chart = get('chart');
		chart.scrollTop = chart.scrollHeight;
		await expect.poll(() => bar('b')).toBeTruthy();
		await wait();
		return chart;
	};

	it('draws the copy of a drag on a line of a tall row that is on the screen', async () => {
		await atBottom();
		const box = bar('b').getBoundingClientRect();
		const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
		bar('b').dispatchEvent(pointer('pointerdown', x, y, own));
		glide(x, y, y - 40);
		await expect.poll(() => onScreen(preview()!)).toBe(true);
		// The line of the dependency starts at the copy.
		const path = document.querySelector<SVGPathElement>('[data-gantt-link]')!;
		const start = path.getPointAtLength(0).matrixTransform(path.getScreenCTM()!);
		expect(Math.abs(start.y - (shown().top + shown().height / 2))).toBeLessThan(2);
		// The scroll of the edge: the copy stays in its place on the screen in each frame.
		glide(x, y - 40, header().bottom + 4);
		const places: number[] = [];
		const scroll = get('chart').scrollTop;
		for (let frame = 0; frame < 20; frame++) {
			await new Promise((resolve) => requestAnimationFrame(resolve));
			places.push(shown().top - header().bottom);
		}
		expect(get('chart').scrollTop).toBeLessThan(scroll - 20);
		expect(Math.max(...places) - Math.min(...places)).toBeLessThan(2);
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		window.dispatchEvent(pointer('pointerup', x, y, own));
	});

	it('goes with the keys into a tall row by the least scroll', async () => {
		const chart = await atBottom();
		bar('b').focus();
		const top = chart.scrollTop;
		await userEvent.keyboard(' {ArrowUp}');
		await expect.poll(() => preview()?.closest('[data-gantt-row]')).toBe(row('T'));
		await wait();
		expect(onScreen(preview()!)).toBe(true);
		expect(Math.abs(chart.scrollTop - top)).toBeLessThanOrEqual(40);
		await userEvent.keyboard('{Escape}');
	});

	it('follows a key drop that takes the bar to a different line', async () => {
		const tasks = [
			task('b', '2026-03-03', '2026-03-03', { rowId: 'C' }),
			...lines('C', { start: '2026-03-01', end: '2026-03-05' })
		];
		const { read } = await show(two(tasks, ['C']));
		await ready();
		const chart = get('chart');
		chart.scrollTop = chart.scrollHeight;
		await expect.poll(() => bar('b')).toBeTruthy();
		bar('b').focus();
		await userEvent.keyboard(' {ArrowRight}{ArrowRight}{ArrowRight}{Enter}');
		await expect.poll(() => read().tasks[0].start).toBe('2026-03-06');
		await expect.poll(() => onScreen(bar('b'))).toBe(true);
	});
});

/** `es-US` writes `p. m.`: a sentence adds no period after it. */
describe('Gantt, a time that ends with a period', () => {
	const tasks = [task(1, '2026-03-02T09:00:00Z', '2026-03-02T17:00:00Z')];

	it.each([
		['a drop', {}],
		['a refused place', { canChange: () => false }],
		['a refused change', { onTaskChange: () => false }]
	])('ends what it says of %s with one period', async (_, more) => {
		const said = () => document.querySelector('[data-live-announcer]')?.textContent ?? '';
		await show({ tasks, locale: 'es-US', ...more });
		await ready();
		bar(1).focus();
		await userEvent.keyboard(' ');
		await expect.poll(said).toContain('Task 1');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(said).not.toContain('Task 1');
		// A bad place says why after the time.
		expect(said()).not.toContain('..');
		await userEvent.keyboard('{Enter}');
		await expect.poll(said).toContain('Task 1');
		expect(said()).toMatch(/[^.]\.$/);
		expect(said()).not.toContain('..');
	});
});

describe('Gantt, the line of the copy of a drag', () => {
	const own = { pointerId: 7 };
	const rows = [
		{ id: 'a', title: 'a' },
		{ id: 'b', title: 'b' }
	];
	const of = (rowId: string, id: string, start: string, end: string) =>
		task(id, `2026-03-${start}`, `2026-03-${end}`, { rowId });
	// Two bars at the same time, far from the others: the row has two lines.
	const two = [of('a', 'p', '14', '14'), of('a', 'q', '14', '14')];
	const overlapping = [of('a', 'x', '02', '04'), of('a', 'm', '03', '05')];
	const lineOf = (node: HTMLElement) => {
		const top = node.closest('[data-gantt-row]')!.getBoundingClientRect().top;
		return Math.floor((node.getBoundingClientRect().top - top) / 40);
	};

	/** Drags the bar `m`, or one of its edges, by some days and rows. It does not release. */
	async function drag(days: number, lines = 0, edge?: 'start' | 'end') {
		let source = bar('m');
		if (edge) {
			source.dispatchEvent(pointer('pointerover', 0, 0, { buttons: 0 }));
			flushSync();
			source = source.querySelector<HTMLElement>(`[data-gantt-resize="${edge}"]`)!;
		}
		const box = source.getBoundingClientRect();
		const x = edge === 'end' ? box.right - 2 : edge === 'start' ? box.left + 2 : box.left + 10;
		const y = box.top + box.height / 2;
		const to = [x + days * 40, y + lines * 40] as const;
		source.dispatchEvent(pointer('pointerdown', x, y, own));
		window.dispatchEvent(pointer('pointermove', ...to, own));
		flushSync();
		return () => window.dispatchEvent(pointer('pointerup', ...to, own));
	}

	async function keys(...pressed: string[]) {
		bar('m').focus();
		await userEvent.keyboard(' ');
		for (const key of pressed) await userEvent.keyboard(key);
		return () => userEvent.keyboard('{Enter}');
	}

	const up = [of('a', 'w', '02', '08'), ...two, of('b', 'm', '03', '04')];

	it.each([
		['a move away from an overlap', overlapping, () => drag(3), 0],
		[
			'a key move away from an overlap',
			overlapping,
			() => keys('{ArrowRight}', '{ArrowRight}', '{ArrowRight}'),
			0
		],
		[
			'a resize of the start onto a bar',
			[of('a', 'x', '02', '06'), of('a', 'm', '07', '08'), ...two],
			() => drag(-2, 0, 'start'),
			1
		],
		[
			'a resize of the end past a bar with the same start',
			[of('a', 'x', '02', '05'), of('a', 'm', '02', '03')],
			() => drag(5, 0, 'end'),
			0
		],
		['a move to a different row', up, () => drag(0, -1), 1],
		['a key move to a different row', up, () => keys('{ArrowUp}'), 1]
	])('draws the copy where %s drops the bar', async (_, tasks, start, line) => {
		const { read } = await show({ tasks, rows, defaultDate: '2026-03-02' });
		await ready();
		const before = JSON.stringify(read().tasks);
		const drop = await start();
		await expect.poll(() => preview() && lineOf(preview()!)).toBe(line);
		const { top } = preview()!.getBoundingClientRect();
		await drop();
		await expect.poll(() => JSON.stringify(read().tasks)).not.toBe(before);
		await expect.poll(() => preview()).toBeNull();
		expect(bar('m').getBoundingClientRect().top).toBeCloseTo(top, 0);
	});

	// A row does not change its height during a drag.
	it('keeps the copy on the first line when the line of the drop is not in the row yet', async () => {
		await show({ tasks: [of('a', 'w', '02', '08'), of('b', 'm', '03', '04')], rows });
		await ready();
		const height = row('a').offsetHeight;
		const drop = await keys('{ArrowUp}');
		await expect.poll(() => preview()?.closest('[data-gantt-row]')).toBe(row('a'));
		expect(lineOf(preview()!)).toBe(0);
		expect(row('a').offsetHeight).toBe(height);
		await drop();
		await expect.poll(() => lineOf(bar('m'))).toBe(1);
	});

	it.each(['Escape', 'pointercancel'])('leaves the line of the bar after %s', async (end) => {
		await show({ tasks: overlapping, rows, defaultDate: '2026-03-02' });
		await ready();
		const { top } = bar('m').getBoundingClientRect();
		await drag(3);
		await expect.poll(() => preview() && lineOf(preview()!)).toBe(0);
		if (end === 'Escape') await userEvent.keyboard('{Escape}');
		else window.dispatchEvent(pointer('pointercancel', 0, 0, own));
		flushSync();
		await expect.poll(() => preview()).toBeNull();
		expect(bar('m').getBoundingClientRect().top).toBeCloseTo(top, 0);
	});
});
