import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import GanttTest from '../root/gantt-test.svelte';

const tasks = [
	{ id: 'a', title: 'Group' },
	{ id: 1, parentId: 'a', title: 'Design', start: '2026-03-02', end: '2026-03-04', progress: 100 },
	{ id: 2, title: 'Launch', start: '2026-03-05', milestone: true }
];
const show = (props: Record<string, unknown> = {}) =>
	render(GanttTest, { props: { tasks, ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector);

afterEach(() => {
	vi.useRealTimers();
});

describe('Gantt.Chart', () => {
	it('is a tree grid with its headers and its rows', async () => {
		await show();
		const chart = get('chart');
		expect(chart.getAttribute('role')).toBe('treegrid');
		expect(chart.getAttribute('aria-label')).toBe('Gantt chart');
		expect(chart.querySelector('[role="columnheader"][aria-label]')?.ariaLabel).toBe('Dates');
		expect(chart.getAttribute('aria-rowcount')).toBe('4');
		expect(chart.querySelectorAll('[role="columnheader"]')).toHaveLength(2);
		expect(chart.querySelectorAll('[role="rowheader"]')).toHaveLength(3);
		expect(chart.querySelectorAll('[role="gridcell"]')).toHaveLength(3);
	});

	it('takes the focus to scroll the time only when it has no rows', async () => {
		await show({ tasks: [] });
		expect(get('chart').tabIndex).toBe(0);
	});

	it('gives your classes to its elements', async () => {
		const keys = ['header', 'labelHeader', 'axis', 'row', 'label', 'toggle', 'link'];
		keys.push('bar', 'barTitle', 'resizeHandle');
		await show({
			classes: Object.fromEntries(keys.map((key) => [key, `my-${key}`])),
			dependencies: [{ from: 1, to: 2 }]
		});
		await userEvent.unhover(all('.my-bar')[1]);
		await userEvent.hover(all('.my-bar')[1]);
		await expect.poll(() => all('.my-resizeHandle')).toHaveLength(2);
		const counts = keys.map((key) => all(`.my-${key}`).length);
		expect(counts).toEqual([1, 1, 1, 3, 3, 3, 1, 3, 2, 2]);
	});

	it('gives one class to the units, and one to the columns behind the bars', async () => {
		await show({ classes: { columnHeader: 'unit', columnGroup: 'group', column: 'column' } });
		expect(all('.unit').length).toBeGreaterThan(10);
		expect(all('.column')).toHaveLength(all('.unit').length);
		expect(all('.group').length).toBeGreaterThan(0);
		expect(all('.group').length).toBeLessThan(5);
	});

	it('changes only the elements of the class that changes', async () => {
		const classes = { row: 'a', column: 'b', bar: 'c' };
		const screen = await show({ classes });
		const records: MutationRecord[] = [];
		const observer = new MutationObserver((list) => records.push(...list));
		await expect.poll(() => all('[data-gantt-row]').length).toBe(3);
		await new Promise((resolve) => setTimeout(resolve, 60));
		observer.observe(get('root'), { subtree: true, childList: true, attributes: true });
		await screen.rerender({ classes: { ...classes, row: 'd' } } as never);
		await expect.poll(() => all('.d').length).toBe(3);
		const targets = records.map(({ target }) => target as HTMLElement);
		expect(targets.every((target) => target.hasAttribute('data-gantt-row'))).toBe(true);
		observer.disconnect();
	});

	it('gives the height of its header to your styles, and follows it', async () => {
		await show({ classes: { header: 'my-header' } });
		const header = all('.my-header')[0];
		const height = () => get('chart').style.getPropertyValue('--gantt-header-height');
		await expect.poll(height).toBe(`${header.offsetHeight}px`);
		header.style.paddingTop = '30px';
		await expect.poll(height).toBe(`${header.offsetHeight}px`);
	});

	it.each([
		['hour', /^9:42\sAM$/],
		['day', /^Mar 3$/],
		['month', /^Mar 3$/]
	])('shows the current time on the scale of the %s when you ask', async (scale, text) => {
		vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-03-03T14:42:00Z') });
		const props = { scale, timeZone: 'America/Bogota' };
		const screen = await show(props);
		await expect.poll(() => all('[data-gantt-now]').length).toBe(1);
		expect(all('[data-gantt-now-label]')).toHaveLength(0);
		screen.unmount();

		await show({ ...props, classes: { nowLabel: 'my-now' }, chart: { nowLabel: true } });
		await expect.poll(() => all('[data-gantt-header] .my-now').length).toBe(1);
		const label = all('.my-now')[0];
		expect(label.textContent?.trim()).toMatch(text);
		const box = label.getBoundingClientRect();
		const line = all('[data-gantt-now]')[0].getBoundingClientRect();
		expect(box.left + box.width / 2).toBeCloseTo(line.left, 0);
	});

	it('keeps the names and the time scale on the screen during a scroll', async () => {
		const many = Array.from({ length: 50 }, (_, id) => ({ id, title: 'x', start: '2026-03-02' }));
		await show({ tasks: [...many, { id: 'late', title: 'Late', start: '2027-03-02' }] });
		const chart = get('chart');
		chart.scrollTo(2000, 400);
		// A browser puts the scroll on a pixel of the device, thus it can stop a little short of 2000.
		await expect.poll(() => Math.round(chart.scrollLeft)).toBe(2000);
		const box = chart.getBoundingClientRect();
		const label = document.querySelector('[data-gantt-label]')!.getBoundingClientRect();
		const header = document.querySelector('[data-gantt-header]')!.getBoundingClientRect();
		expect(label.left).toBeCloseTo(box.left, 0);
		expect(header.top).toBeCloseTo(box.top, 0);
	});
});
