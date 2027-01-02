import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';
import { scrollScript } from './pre-paint.js';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector);

/** Moves the pointer to a time of a column, over the element that is there. */
async function hover(date: string, minutes: number, init: PointerEventInit = {}) {
	const column = document.querySelector<HTMLElement>(
		`[data-scheduler-column][data-date="${date}"]`
	)!;
	const grid = get('time-grid');
	const scroll = Math.round((column.offsetHeight * minutes) / 1440 - 120);
	if (Math.abs(grid.scrollTop - scroll) > 60) {
		grid.scrollTop = scroll;
		// The event of the scroll comes with a frame, and it hides the slot.
		await new Promise((resolve) => setTimeout(resolve, 60));
	}
	const { left, top, width, height } = column.getBoundingClientRect();
	const clientX = left + width / 2;
	const clientY = top + (height * minutes) / 1440;
	const target = document.elementFromPoint(clientX, clientY)!;
	const event = { bubbles: true, clientX, clientY, pointerType: 'mouse', ...init };
	target.dispatchEvent(new PointerEvent('pointermove', event));
	flushSync();
	return { target, clientX, clientY };
}

afterEach(() => {
	vi.useRealTimers();
});

describe('Scheduler.TimeGrid', () => {
	it('opens at the scroll time', async () => {
		await show({ grid: { scrollTime: '12:00' } });
		const grid = get('time-grid');
		const body = grid.querySelector<HTMLElement>('[data-scheduler-body]')!;
		await expect.poll(() => Math.round(grid.scrollTop)).toBe(Math.round(body.offsetHeight / 2));
	});

	describe('when the content grows after the first look', () => {
		const slot = (value: string) => get('root').style.setProperty('--scheduler-slot-height', value);

		it('scrolls to the time when the content can scroll that far', async () => {
			// No scrollbar that takes room: the box of the grid has the same size before and after.
			await show({
				style: '--scheduler-slot-height:0.1rem',
				grid: { style: 'height:400px;scrollbar-width:none', scrollTime: '12:00' }
			});
			const grid = get('time-grid');
			await expect.poll(() => grid.querySelector('[data-scheduler-body]')).not.toBeNull();
			expect(grid.scrollHeight).toBeLessThanOrEqual(grid.clientHeight);
			// The observer of the grid has looked once, and there was nothing to scroll.
			await new Promise((resolve) => setTimeout(resolve, 150));
			slot('1.5rem');
			const body = grid.querySelector<HTMLElement>('[data-scheduler-body]')!;
			await expect.poll(() => Math.round(grid.scrollTop)).toBe(Math.round(body.offsetHeight / 2));
		});

		it('does not scroll after the user scrolled', async () => {
			await show({
				style: '--scheduler-slot-height:0.5rem',
				grid: { style: 'height:400px;scrollbar-width:none', scrollTime: '20:00' }
			});
			const grid = get('time-grid');
			await expect.poll(() => grid.scrollTop).toBeGreaterThan(0);
			await new Promise((resolve) => setTimeout(resolve, 150));
			grid.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: -20 }));
			grid.scrollTop = 20;
			slot('1.5rem');
			await new Promise((resolve) => setTimeout(resolve, 300));
			expect(Math.round(grid.scrollTop)).toBe(20);
		});
	});

	it('hides the row of the full days', async () => {
		const events = [{ id: 1, start: '2026-03-10', end: '2026-03-10' }];
		await show({ events, grid: { hideAllDay: true } });
		await expect.poll(() => document.querySelector('[data-scheduler-body]')).not.toBeNull();
		expect(document.querySelector('[data-scheduler-all-day-row]')).toBeNull();
		expect(document.querySelector('[data-scheduler-event]')).toBeNull();
	});

	it.each([
		['en-US', '9 AM'],
		['en-GB', '09:00']
	])('writes the hours of %s', async (locale, text) => {
		await show({ locale, dayStart: '09:00', dayEnd: '10:00' });
		expect(document.querySelector('[data-scheduler-time-label]')?.textContent?.trim()).toBe(text);
	});

	it('takes the focus to scroll the hours only when nothing in it can', async () => {
		await show();
		expect(get('time-grid').tabIndex).toBe(0);
	});

	it('leaves the tab stop to the events', async () => {
		await show({ events: [{ id: 1, start: '2026-03-10', end: '2026-03-10' }] });
		await expect.poll(() => document.querySelector('[data-scheduler-event]')).not.toBeNull();
		expect(get('time-grid').hasAttribute('tabindex')).toBe(false);
	});

	it('gives your classes to its elements', async () => {
		const keys = ['header', 'columnHeader', 'resourceHeader', 'allDayRow', 'allDayCell'];
		keys.push('allDayLabel', 'axis', 'timeLabel', 'slot', 'column', 'range');
		await show({
			classes: Object.fromEntries(keys.map((key) => [key, `my-${key}`])),
			resources: [{ id: 'a' }],
			ranges: [{ start: '2026-03-10', end: '2026-03-10' }]
		});
		const counts = keys.map((key) => all(`.my-${key}`).length);
		// The axis has two parts: the hours and the corner above them.
		expect(counts).toEqual([1, 7, 1, 1, 7, 1, 2, 24, 48, 7, 1]);
	});

	it('changes only the elements of the class that changes', async () => {
		const classes = { slot: 'a', column: 'b' };
		const screen = await show({ classes });
		const records: MutationRecord[] = [];
		const observer = new MutationObserver((list) => records.push(...list));
		observer.observe(get('root'), { subtree: true, childList: true, attributes: true });
		await screen.rerender({ classes: { ...classes, slot: 'c' } } as never);
		await expect.poll(() => all('.c').length).toBe(48);
		const targets = new Set(records.map(({ target }) => target as HTMLElement));
		expect([...targets].every((target) => target.hasAttribute('data-scheduler-slot'))).toBe(true);
		observer.disconnect();
	});

	it('gives the height of its header to your styles, and follows it', async () => {
		await show({ classes: { header: 'my-header' } });
		const grid = get('time-grid');
		const header = grid.querySelector<HTMLElement>('.my-header')!;
		const height = () => grid.style.getPropertyValue('--scheduler-header-height');
		await expect.poll(height).toBe(`${header.offsetHeight}px`);
		header.style.paddingTop = '30px';
		await expect.poll(height).toBe(`${header.offsetHeight}px`);
	});

	it('shows the current time on the hours when you ask for it, in the time zone', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-03-11T14:42:00Z') });
		const screen = await show({ timeZone: 'America/Bogota' });
		await expect.poll(() => all('[data-scheduler-now]').length).toBe(1);
		expect(all('[data-scheduler-now-label]')).toHaveLength(0);
		screen.unmount();

		await show({
			timeZone: 'America/Bogota',
			classes: { nowLabel: 'my-now' },
			grid: { nowLabel: true }
		});
		await expect.poll(() => all('[data-scheduler-axis] .my-now').length).toBe(1);
		const label = all('.my-now')[0];
		expect(label.textContent?.trim()).toMatch(/^9:42\sAM$/);
		const line = all('[data-scheduler-now]')[0].getBoundingClientRect();
		expect(label.getBoundingClientRect().top).toBeCloseTo(line.top, 0);
	});

	it('shows no current time in a different week', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-05-20T10:00:00Z') });
		await show({ grid: { nowLabel: true } });
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(all('[data-scheduler-now-label]')).toHaveLength(0);
	});
});

describe('Scheduler.TimeGrid: the script of the server HTML', () => {
	// The script of the server runs while the page parses. Here it runs on a grid that the
	// component made, and it must put the grid where the component puts it.
	it('scrolls to the time and the date, as the component does', async () => {
		await show({
			date: '2026-03-11',
			view: 'week',
			grid: {
				style: 'height:400px;width:420px;--scheduler-column-width:200px',
				scrollTime: '10:00'
			}
		});
		const grid = get('time-grid');
		await expect.poll(() => grid.scrollTop).toBeGreaterThan(0);
		await expect.poll(() => grid.scrollLeft).toBeGreaterThan(0);
		const [top, left] = [grid.scrollTop, grid.scrollLeft];
		grid.scrollTop = 0;
		grid.scrollLeft = 0;
		const script = document.createElement('script');
		script.textContent = scrollScript(600, 0, 1440, '2026-03-11').replace(
			/^<script>|<\/script>$/g,
			''
		);
		grid.after(script);
		expect(grid.scrollTop).toBe(top);
		expect(grid.scrollLeft).toBe(left);
		script.remove();
	});

	it('leaves a grid without a body as it is', () => {
		const grid = document.body.appendChild(document.createElement('div'));
		const script = document.createElement('script');
		script.textContent = scrollScript(600, 0, 1440, '2026-03-11').replace(
			/^<script>|<\/script>$/g,
			''
		);
		grid.after(script);
		expect(grid.scrollTop).toBe(0);
		script.remove();
		grid.remove();
	});

	it('is gone when the component has mounted', async () => {
		await show({});
		const ours = () =>
			[...document.querySelectorAll('script')].filter((node) =>
				node.textContent?.includes('currentScript')
			);
		await expect.poll(ours).toHaveLength(0);
	});
});

describe('Scheduler.TimeGrid: the empty time under the pointer', () => {
	const slot = () => document.querySelector<HTMLElement>('[data-scheduler-hover]');
	const events = [{ id: 1, start: '2026-03-10T14:00:00Z', end: '2026-03-10T15:00:00Z' }];
	const onCreate = () => {};

	it('shows the slot that a click creates', async () => {
		const created: { start: string; end: string }[] = [];
		await show({
			onCreate: (change: { start: string; end: string }) => created.push(change),
			classes: { hover: 'my-hover' }
		});
		const { target, clientX, clientY } = await hover('2026-03-10', 610);
		const box = slot()!.getBoundingClientRect();
		expect(slot()!.className).toBe('my-hover');
		expect(getComputedStyle(slot()!).pointerEvents).toBe('none');
		const column = target.closest('[data-scheduler-column]')!.getBoundingClientRect();
		expect(box.left).toBeCloseTo(column.left, 0);
		expect(box.width).toBeCloseTo(column.width, 0);
		expect(box.top).toBeCloseTo(column.top + (column.height * 600) / 1440, 0);
		target.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
		expect(created[0]).toMatchObject({
			start: '2026-03-10T10:00:00+00:00',
			end: '2026-03-10T10:30:00+00:00'
		});
	});

	it('changes nothing in the document while the pointer stays in the slot', async () => {
		await show({ onCreate });
		await hover('2026-03-10', 601);
		const records: MutationRecord[] = [];
		const observer = new MutationObserver((list) => records.push(...list));
		observer.observe(get('root'), { subtree: true, childList: true, attributes: true });
		for (const minutes of [605, 612, 620, 628]) await hover('2026-03-10', minutes);
		expect([...records, ...observer.takeRecords()]).toHaveLength(0);
		await hover('2026-03-11', 628);
		expect(all('[data-scheduler-hover]')).toHaveLength(1);
		observer.disconnect();
	});

	it('hides over an event, over a blocked range, for a finger and after a scroll', async () => {
		const ranges = [{ start: '2026-03-11T14:00:00Z', end: '2026-03-11T15:00:00Z' }];
		await show({ onCreate, events, ranges });
		await expect.poll(() => all('[data-scheduler-event]').length).toBe(1);
		await hover('2026-03-10', 800);
		expect(slot()).not.toBeNull();
		await hover('2026-03-10', 870);
		expect(slot()).toBeNull();
		await hover('2026-03-11', 800);
		expect(slot()).not.toBeNull();
		await hover('2026-03-11', 870);
		expect(slot()).toBeNull();
		await hover('2026-03-11', 800, { pointerType: 'touch' });
		expect(slot()).toBeNull();
		await hover('2026-03-11', 800);
		get('time-grid').scrollTop += 20;
		await expect.poll(slot).toBeNull();
	});

	it('has the width of a column for the keyboard too', async () => {
		await show({ onCreate });
		const cursor = document.querySelector<HTMLElement>('[data-scheduler-cursor]')!;
		const column = document.querySelector<HTMLElement>('[data-scheduler-column]')!;
		await expect.poll(() => cursor.offsetWidth).toBe(column.offsetWidth);
	});

	// The cursor is invisible without the focus. If it had the class at all times, a style such as a
	// ring would be there when it is not, and the focus would change nothing that a style can tell.
	it('gives the class of a selection to the cursor of the keyboard only with the focus', async () => {
		await show({ onCreate, classes: { selection: 'my-selection' } });
		const cursor = document.querySelector<HTMLElement>('[data-scheduler-cursor]')!;
		expect(cursor.classList.contains('my-selection')).toBe(false);
		cursor.focus();
		await expect.poll(() => cursor.classList.contains('my-selection')).toBe(true);
		cursor.blur();
		await expect.poll(() => cursor.classList.contains('my-selection')).toBe(false);
	});

	it('does not show when the user cannot create an event', async () => {
		await show();
		await hover('2026-03-10', 610);
		expect(slot()).toBeNull();
	});
});
