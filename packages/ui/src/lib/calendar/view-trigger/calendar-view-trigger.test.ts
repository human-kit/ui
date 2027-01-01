import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from '../root/calendar-view-test.svelte';

const triggers = () =>
	Array.from(document.querySelectorAll<HTMLButtonElement>('[data-calendar-view-trigger]'));
const trigger = () => triggers()[0];
const view = () => document.querySelector('[data-testid="view"]')!.textContent;
const monthCell = (month: string) =>
	document.querySelector<HTMLElement>(`[data-month="${month}"]`)!;
const yearCell = (year: number | string) =>
	document.querySelector<HTMLElement>(`[data-year="${year}"]`)!;
const dayCell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`)!;
const active = () => document.activeElement as HTMLElement;
const text = (element: Element) => element.textContent?.trim();

describe('Calendar.ViewTrigger', () => {
	it('shows month and year in one trigger, and a press opens the years', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-12-22' });
		expect(triggers()).toHaveLength(1);
		expect(trigger().getAttribute('data-calendar-view-trigger')).toBe('heading');
		await userEvent.click(trigger());
		await expect.poll(() => view()).toBe('years');
		expect(trigger().getAttribute('data-view')).toBe('years');
		expect(trigger().hasAttribute('data-open')).toBe(true);
		expect(trigger().getAttribute('aria-label')).toBe('Select year, Back to days');
	});

	it('goes up one level with each press: days, years, back to the days', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-12-22' });
		await userEvent.click(trigger());
		await userEvent.click(trigger());
		await expect.poll(() => view()).toBe('days');
		expect(active()).toBe(dayCell('2026-12-22'));
	});

	it('goes from the months back to the years with a press on the year', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-12-22' });
		await userEvent.click(trigger());
		await userEvent.click(yearCell(2010));
		await expect.poll(() => view()).toBe('months');
		expect(text(trigger())).toBe('2010');
		expect(trigger().getAttribute('aria-expanded')).toBe('true');
		expect(trigger().getAttribute('aria-label')).toBe('2010, Select year');
		await userEvent.click(trigger());
		await expect.poll(() => view()).toBe('years');
		// The list opens on the year that the user looked at.
		await expect.poll(() => active()).toBe(yearCell(2010));
	});

	it('has a month trigger and a year trigger that open their own view', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-12-22', triggers: 'split' });
		expect(triggers().map(text)).toEqual(['December', '2026']);
		expect(triggers().map((item) => item.getAttribute('aria-label'))).toEqual([
			'December, Select month',
			'2026, Select year'
		]);

		await userEvent.click(triggers()[0]);
		await expect.poll(() => view()).toBe('months');
		expect(text(triggers()[0])).toBe('December');
		expect(triggers()[0].getAttribute('aria-expanded')).toBe('true');
		expect(triggers()[1].getAttribute('aria-expanded')).toBe('false');
		await expect.poll(() => active()).toBe(monthCell('2026-12'));

		await userEvent.click(triggers()[1]);
		await expect.poll(() => view()).toBe('years');
		expect(triggers()[1].getAttribute('aria-expanded')).toBe('true');
		expect(text(triggers()[1])).toBe('2026');

		// The month trigger shows the months of the visible year, not of the year that the focus is on.
		await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
		await userEvent.click(triggers()[0]);
		await expect.poll(() => view()).toBe('months');
		expect(text(triggers()[1])).toBe('2026');
	});

	it('goes back to the days when the open trigger is pressed again', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-12-22', triggers: 'split' });
		await userEvent.click(triggers()[0]);
		await userEvent.click(triggers()[0]);
		await expect.poll(() => view()).toBe('days');
	});

	it('opens from the keyboard and does not close the view with Tab', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-12-22' });
		trigger().focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => view()).toBe('years');
		await expect.poll(() => active()).toBe(yearCell(2026));
		await userEvent.keyboard('{Tab}');
		expect(view()).toBe('years');
	});

	it('shows the month and the year of the first visible month when several are visible', async () => {
		await render(CalendarViewTest, {
			defaultValue: '2026-12-22',
			triggers: 'split',
			visibleMonths: 2
		});
		expect(triggers().map(text)).toEqual(['December', '2026']);
		await userEvent.click(triggers()[1]);
		await userEvent.click(yearCell(2000));
		await userEvent.click(monthCell('2000-03'));
		await expect.poll(() => view()).toBe('days');
		expect(document.querySelectorAll('[data-calendar-month]')).toHaveLength(2);
		expect(text(triggers()[0])).toBe('March');
		expect(
			Array.from(document.querySelectorAll('[role="grid"]')).map((grid) =>
				grid.getAttribute('aria-label')
			)
		).toEqual(['March 2000', 'April 2000']);
	});

	it('calls onViewChange for each change that the user makes', async () => {
		const onViewChange = vi.fn();
		await render(CalendarViewTest, { defaultValue: '2026-12-22', onViewChange });
		await userEvent.click(trigger());
		await userEvent.click(yearCell(2020));
		await userEvent.click(monthCell('2020-02'));
		expect(onViewChange.mock.calls.map((call) => call[0])).toEqual(['years', 'months', 'days']);
	});

	it('starts in the view that the parent gives', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-12-22', initialView: 'months' });
		expect(view()).toBe('months');
		expect(document.querySelectorAll('[data-month]')).toHaveLength(12);
		expect(document.querySelector('[data-calendar-grid]')).toBeNull();
		await userEvent.click(monthCell('2026-03'));
		await expect.poll(() => view()).toBe('days');
	});

	// The presses that it takes to reach the days of a month, for the two designs of the heading.
	// A press is one click or one key on the keyboard.
	describe('presses', () => {
		async function run(
			triggersMode: 'heading' | 'split',
			steps: (press: (action: () => Promise<void>) => Promise<void>) => Promise<void>
		) {
			await render(CalendarViewTest, { defaultValue: '2026-12-22', triggers: triggersMode });
			let count = 0;
			await steps(async (action) => {
				count += 1;
				await action();
			});
			await expect.poll(() => view()).toBe('days');
			return count;
		}

		it('takes 3, 3, 3 presses with one heading trigger', async () => {
			const month = await run('heading', async (press) => {
				await press(() => userEvent.click(trigger()));
				await press(() => userEvent.click(yearCell(2026)));
				await press(() => userEvent.click(monthCell('2026-03')));
			});
			expect(text(trigger())).toBe('March 2026');
			document.body.innerHTML = '';

			const year = await run('heading', async (press) => {
				await press(() => userEvent.click(trigger()));
				await press(() => userEvent.click(yearCell(1990)));
				await press(() => userEvent.click(monthCell('1990-12')));
			});
			expect(text(trigger())).toBe('December 1990');
			expect([month, year]).toEqual([3, 3]);
		});

		it('takes 2, 3, 3 presses with a month trigger and a year trigger', async () => {
			const month = await run('split', async (press) => {
				await press(() => userEvent.click(triggers()[0]));
				await press(() => userEvent.click(monthCell('2026-03')));
			});
			expect(text(triggers()[0])).toBe('March');
			document.body.innerHTML = '';

			const year = await run('split', async (press) => {
				await press(() => userEvent.click(triggers()[1]));
				await press(() => userEvent.click(yearCell(1990)));
				await press(() => userEvent.click(monthCell('1990-12')));
			});
			expect(text(triggers()[1])).toBe('1990');
			expect([month, year]).toEqual([2, 3]);
		});
	});
});
