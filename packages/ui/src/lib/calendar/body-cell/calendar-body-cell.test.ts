import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { createFinger } from '../../test-utils/real-input.js';
import CalendarRootTest from '../root/calendar-root-test.svelte';
import { formatCalendarDate, getTodayUtcDate } from '../root/date-utils.js';

function getGridCellByDate(date: string) {
	const element = document.querySelector<HTMLElement>(`[role="gridcell"][data-date="${date}"]`);
	if (!element) {
		throw new Error(`Grid cell "${date}" was not rendered.`);
	}

	return {
		element: () => element,
		click: () => element.click()
	};
}

// The interactive element is the inner `[role="button"]` div (it owns the
// onclick/onmouseenter handlers and the data-selected / data-range-* flags),
// nested inside the `[role="gridcell"]` td. Interaction and selection-state
// assertions must target this element, not the td.
function getDayButton(date: string) {
	const element = document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`);
	if (!element) {
		throw new Error(`Day button "${date}" was not rendered.`);
	}

	return {
		element: () => element,
		click: () => element.click()
	};
}

async function tap(element: Element) {
	const finger = createFinger();
	await finger.down(element);
	await finger.up();
}

describe('Calendar.BodyCell', () => {
	it('marks defaultValue date as selected', async () => {
		await render(CalendarRootTest, { defaultValue: '2026-02-10' });
		await expect
			.poll(() => document.querySelector('[role="button"][data-date="2026-02-10"][data-selected]'))
			.toBeTruthy();
	});

	it.each([
		['ar-EG', '١٥'],
		['fa-IR', '۱۵'],
		['ja-JP', '15'],
		['en-US', '15']
	])('writes the number of the day in the digits of %s', async (locale, expected) => {
		await render(CalendarRootTest, { locale, defaultValue: '2026-02-10' });
		const day = document.querySelector('[role="button"][data-date="2026-02-15"]')!;
		expect(day.textContent?.trim()).toBe(expected);
	});

	it('updates selected date on click', async () => {
		await render(CalendarRootTest, { defaultValue: '2026-02-10' });
		const nextDate = getDayButton('2026-02-12');

		await nextDate.click();
		const selectedCell = document.querySelector(
			'[role="button"][data-date="2026-02-12"][data-selected]'
		);
		expect(selectedCell).toBeTruthy();
	});

	it('disables unavailable dates', async () => {
		await render(CalendarRootTest, {
			defaultValue: '2026-02-10',
			isDateUnavailable: (date: string) => date === '2026-02-15'
		});

		const unavailableCell = getGridCellByDate('2026-02-15');
		expect(unavailableCell.element()?.getAttribute('aria-disabled')).toBe('true');
		expect(unavailableCell.element()?.getAttribute('data-disabled')).toBe('true');
		expect(unavailableCell.element()?.getAttribute('data-unavailable')).toBe('true');
	});

	it('marks today with aria-current=date', async () => {
		const today = formatCalendarDate(getTodayUtcDate());
		await render(CalendarRootTest, { defaultValue: today });
		const todayCell = document.querySelector(`[role="gridcell"][data-date="${today}"]`);

		expect(todayCell).toBeTruthy();
		expect(todayCell?.getAttribute('aria-current')).toBe('date');
	});

	// INVERTED: disabled/readonly calendars must still SHOW their selection
	// (aria-selected/data-selected); only mutation is blocked.
	it('keeps exposing selected state when calendar is disabled', async () => {
		await render(CalendarRootTest, {
			defaultValue: '2026-02-10',
			disabled: true
		});

		const selectedCell = getGridCellByDate('2026-02-10');
		expect(selectedCell.element()?.getAttribute('aria-selected')).toBe('true');
		expect(
			document.querySelector('[role="button"][data-date="2026-02-10"][data-selected]')
		).toBeTruthy();
	});

	it('keeps exposing selected state when calendar is read-only', async () => {
		await render(CalendarRootTest, {
			defaultValue: '2026-02-10',
			readonly: true
		});

		const selectedCell = getGridCellByDate('2026-02-10');
		expect(selectedCell.element()?.getAttribute('aria-selected')).toBe('true');
		expect(
			document.querySelector('[role="button"][data-date="2026-02-10"][data-selected]')
		).toBeTruthy();
	});

	it('does not change the selection on click when calendar is read-only', async () => {
		await render(CalendarRootTest, {
			defaultValue: '2026-02-10',
			readonly: true
		});

		const otherDay = getDayButton('2026-02-12');
		await otherDay.click();

		expect(
			document.querySelector('[role="button"][data-date="2026-02-10"][data-selected]')
		).toBeTruthy();
		expect(
			document.querySelector('[role="button"][data-date="2026-02-12"][data-selected]')
		).toBeFalsy();
	});

	it('does not focus a day cell on click when calendar is disabled', async () => {
		await render(CalendarRootTest, {
			defaultValue: '2026-02-10',
			disabled: true
		});
		const day = getGridCellByDate('2026-02-10');
		const dayElement = day.element()!;

		dayElement.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
		dayElement.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

		expect(document.activeElement).not.toBe(dayElement);
	});

	it('shows range preview flags while hovering before range confirmation', async () => {
		await render(CalendarRootTest, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-10' }
		});

		const endCandidate = getDayButton('2026-02-13');
		endCandidate.element()?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));

		await expect
			.poll(() =>
				document.querySelector('[role="button"][data-date="2026-02-10"][data-range-start]')
			)
			.toBeTruthy();
		await expect
			.poll(() => document.querySelector('[role="button"][data-date="2026-02-13"][data-range-end]'))
			.toBeTruthy();
		await expect
			.poll(() => document.querySelector('[role="button"][data-date="2026-02-12"][data-in-range]'))
			.toBeTruthy();
	});

	// INVERTED: mouseleave must clear the hover preview (it used to freeze the
	// last valid preview, letting Enter commit against a stale hover).
	it('clears the hover preview on mouseleave and ignores unreachable hover targets', async () => {
		await render(CalendarRootTest, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-02' },
			isDateUnavailable: (date: string) => date === '2026-02-07'
		});

		const validPreviewCell = getDayButton('2026-02-05');
		validPreviewCell.element()?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));

		await expect
			.poll(() => document.querySelector('[role="button"][data-date="2026-02-05"][data-range-end]'))
			.toBeTruthy();

		validPreviewCell.element()?.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));

		await expect
			.poll(() => document.querySelector('[role="button"][data-date="2026-02-05"][data-range-end]'))
			.toBeFalsy();

		const unreachableCell = getDayButton('2026-02-08');
		unreachableCell.element()?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));

		expect(
			document.querySelector('[role="button"][data-date="2026-02-08"][data-range-end]')
		).toBeFalsy();
		expect(document.querySelector('[data-range-end]')).toBeFalsy();
	});

	// The modality can change while the element already holds focus, and no focus event fires
	// to report it. A key that the component ignores must bring the ring back, the same as in
	// React Aria and Base UI.
	it('shows the focus ring when a key press follows a pointer press', async () => {
		await render(CalendarRootTest);
		const cell = document.querySelector<HTMLElement>('[role="gridcell"][data-date]')!;

		await userEvent.click(cell);
		await expect.poll(() => cell.getAttribute('data-focused')).toBe('true');
		expect(cell.getAttribute('data-focus-visible')).toBeNull();

		await userEvent.keyboard('{F9}');
		await expect.poll(() => cell.getAttribute('data-focus-visible')).toBe('true');
	});

	it.each([
		['mouse', (day: Element) => userEvent.click(day)],
		['finger', tap]
	])('selects an outside day with a %s, and keeps the focus on it', async (_, press) => {
		await render(CalendarRootTest, { defaultValue: '2026-02-10', showOutsideDays: true });
		const day = () => document.querySelector('[role="button"][data-date="2026-03-03"]')!;
		await press(day());
		await expect.poll(() => document.querySelector('h2')?.textContent).toBe('March 2026');
		expect(day().getAttribute('data-selected')).toBe('true');
		await expect.poll(() => document.activeElement).toBe(day());
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement?.getAttribute('data-date')).toBe('2026-03-04');
	});

	it('has no hover after a tap, and keeps the one of a mouse', async () => {
		await render(CalendarRootTest, { defaultValue: '2026-02-10' });
		const day = getDayButton('2026-02-12').element();
		await tap(day);
		await expect.poll(() => day.getAttribute('data-selected')).toBe('true');
		expect(day.hasAttribute('data-hovered')).toBe(false);

		await userEvent.hover(getDayButton('2026-02-18').element());
		await userEvent.hover(day);
		await expect.poll(() => day.getAttribute('data-hovered')).toBe('true');
	});
});
