import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ContextsTest from './date-picker-contexts-test.svelte';

const text = (testId: string) => document.querySelector(`[data-testid="${testId}"]`)!.textContent;
const group = (label: string) =>
	document.querySelector<HTMLElement>(`[role="group"][aria-label="${label}"]`)!;
const segmentsOf = (label: string) =>
	Array.from(group(label).querySelectorAll<HTMLElement>('[role="spinbutton"]'));
const button = (name: string) =>
	Array.from(document.querySelectorAll<HTMLElement>('button')).find(
		(element) => element.textContent?.trim() === name
	)!;
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const cell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`);

describe('Spanish locale', () => {
	it('orders the segments as day, month, year with Spanish placeholders', async () => {
		await render(ContextsTest, { locale: 'es-CO', variant: 'single' });
		const segments = segmentsOf('Date');
		expect(segments.map((element) => element.getAttribute('data-type'))).toEqual([
			'day',
			'month',
			'year'
		]);
		expect(segments.map((element) => element.textContent?.trim())).toEqual(['10', '2', '2026']);
	});

	it('shows placeholders with the letters of the language when the value is empty', async () => {
		await render(ContextsTest, { locale: 'es-CO', variant: 'single', defaultValue: '' });
		expect(segmentsOf('Date').map((element) => element.textContent?.trim())).toEqual([
			'dd',
			'mm',
			'aaaa'
		]);
	});

	it('reads a typed date as day first', async () => {
		await render(ContextsTest, { locale: 'es-CO', variant: 'single' });
		const [day, month, year] = segmentsOf('Date');
		day!.focus();
		await userEvent.keyboard('15');
		await userEvent.keyboard('03');
		year!.focus();
		await userEvent.keyboard('2027');
		expect(month!.textContent?.trim()).toBe('3');
		await expect.poll(() => text('first-value')).toBe('2027-03-15');
	});

	it('names the month and the days in Spanish in the popover', async () => {
		await render(ContextsTest, { locale: 'es-CO', variant: 'single' });
		await userEvent.click(button('Open Date'));
		await expect.poll(() => dialog()).not.toBeNull();
		expect(dialog()!.textContent?.toLowerCase()).toContain('febrero');
		expect(cell('2026-02-10')!.getAttribute('aria-label')?.toLowerCase()).toContain('febrero');
	});
});

describe('Right-to-left layout', () => {
	// The popover renders in a portal, so the direction comes from the document, as in an app.
	let previousDir = '';
	beforeEach(() => {
		previousDir = document.documentElement.dir;
		document.documentElement.dir = 'rtl';
	});
	afterEach(() => {
		document.documentElement.dir = previousDir;
	});

	it('moves between the segments against the arrow of the layout', async () => {
		await render(ContextsTest, { locale: 'ar-EG', variant: 'single' });
		const segments = segmentsOf('Date');
		segments[0]!.focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(segments[1]);
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(segments[0]);
	});

	it('lays the first day of the week at the right in the grid', async () => {
		await render(ContextsTest, { locale: 'en-US', variant: 'single' });
		await userEvent.click(button('Open Date'));
		await expect.poll(() => dialog()).not.toBeNull();
		const first = cell('2026-02-09')!.getBoundingClientRect();
		const next = cell('2026-02-10')!.getBoundingClientRect();
		expect(next.left).toBeLessThan(first.left);
	});

	it('moves the focus in the calendar the way the grid reads: ArrowLeft is the next day', async () => {
		await render(ContextsTest, { locale: 'en-US', variant: 'single' });
		await userEvent.click(button('Open Date'));
		await expect.poll(() => document.activeElement).toBe(cell('2026-02-10'));
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => document.activeElement).toBe(cell('2026-02-11'));
		await userEvent.keyboard('{ArrowRight}');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement).toBe(cell('2026-02-09'));
	});

	it('keeps ArrowRight as the next day in a left-to-right layout', async () => {
		document.documentElement.dir = 'ltr';
		await render(ContextsTest, { locale: 'en-US', variant: 'single' });
		await userEvent.click(button('Open Date'));
		await expect.poll(() => document.activeElement).toBe(cell('2026-02-10'));
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement).toBe(cell('2026-02-11'));
	});
});

describe('Two pickers on one page', () => {
	it('keeps the value, the ids, and the open state of each picker apart', async () => {
		await render(ContextsTest, { variant: 'two' });
		const ids = Array.from(document.querySelectorAll('[id]')).map((element) => element.id);
		expect(new Set(ids).size).toBe(ids.length);

		await userEvent.click(button('Open First date'));
		await expect.poll(() => cell('2026-02-12')).not.toBeNull();
		await userEvent.click(cell('2026-02-12')!);
		await expect.poll(() => text('first-value')).toBe('2026-02-12');
		expect(text('second-value')).toBe('');
		await expect.poll(() => dialog()).toBeNull();

		await userEvent.click(button('Open Second date'));
		await expect.poll(() => cell('2026-02-20')).not.toBeNull();
		await userEvent.click(cell('2026-02-20')!);
		await expect.poll(() => text('second-value')).toBe('2026-02-20');
		expect(text('first-value')).toBe('2026-02-12');
		expect(segmentsOf('First date').map((element) => element.textContent?.trim())).toEqual([
			'2',
			'12',
			'2026'
		]);
		expect(segmentsOf('Second date').map((element) => element.textContent?.trim())).toEqual([
			'2',
			'20',
			'2026'
		]);
	});

	it('opens the second calendar after Escape closes the first, with one calendar at a time', async () => {
		await render(ContextsTest, { variant: 'two' });
		await userEvent.click(button('Open First date'));
		await expect.poll(() => document.querySelectorAll('[role="dialog"]').length).toBe(1);
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelectorAll('[role="dialog"]').length).toBe(0);
		await expect.poll(() => document.activeElement).toBe(button('Open First date'));
		await userEvent.click(button('Open Second date'));
		await expect.poll(() => document.querySelectorAll('[role="dialog"]').length).toBe(1);
		expect(dialog()!.getAttribute('aria-label')).toBe('Second date calendar');
	});

	it('does not move the segment focus of one picker into the other', async () => {
		await render(ContextsTest, { variant: 'two' });
		const first = segmentsOf('First date');
		const second = segmentsOf('Second date');
		const inSecond = () => group('Second date').contains(document.activeElement);
		const inFirst = () => group('First date').contains(document.activeElement);
		first[2]!.focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(inSecond()).toBe(false);
		second[0]!.focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(inFirst()).toBe(false);
		expect(document.activeElement).toBe(second[0]);
	});

	it('types in each picker without changing the other', async () => {
		await render(ContextsTest, { variant: 'two' });
		const [month, day] = segmentsOf('Second date');
		month!.focus();
		await userEvent.keyboard('07');
		day!.focus();
		await userEvent.keyboard('04');
		await expect.poll(() => text('second-value')).toBe('2026-07-04');
		expect(text('first-value')).toBe('');
		expect(segmentsOf('First date').map((element) => element.textContent?.trim())).toEqual([
			'2',
			'10',
			'2026'
		]);
	});
});

describe('Picker in a Dialog', () => {
	async function openDialog() {
		await userEvent.click(button('Open dialog'));
		await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull();
	}

	it('opens the calendar above the dialog and Escape closes the calendar first', async () => {
		await render(ContextsTest, { variant: 'dialog' });
		await openDialog();
		await userEvent.click(button('Open Date'));
		await expect.poll(() => document.querySelectorAll('[role="dialog"]').length).toBe(2);
		const calendar = document.querySelector<HTMLElement>('[aria-label="Date calendar"]')!;
		const modal = document.querySelector<HTMLElement>('[role="dialog"][aria-labelledby]')!;
		expect(modal).not.toBeNull();
		expect(modal.contains(calendar) || calendar.contains(modal)).toBe(false);
		await expect.poll(() => document.activeElement).toBe(cell('2026-02-10'));

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[aria-label="Date calendar"]')).toBeNull();
		// The dialog stays open, and the focus goes back to the trigger inside it.
		expect(document.querySelector('[role="dialog"][aria-labelledby]')).not.toBeNull();
		await expect.poll(() => document.activeElement).toBe(button('Open Date'));

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('selects a day with a click inside the dialog and keeps the dialog open', async () => {
		await render(ContextsTest, { variant: 'dialog' });
		await openDialog();
		await userEvent.click(button('Open Date'));
		await expect.poll(() => cell('2026-02-13')).not.toBeNull();
		await userEvent.click(cell('2026-02-13')!);
		await expect.poll(() => text('first-value')).toBe('2026-02-13');
		await expect.poll(() => document.querySelector('[aria-label="Date calendar"]')).toBeNull();
		expect(document.querySelector('[role="dialog"][aria-labelledby]')).not.toBeNull();
	});

	it('lets the user type in the segments inside the dialog', async () => {
		await render(ContextsTest, { variant: 'dialog' });
		await openDialog();
		const [month, day, year] = segmentsOf('Date');
		month!.focus();
		await userEvent.keyboard('03');
		day!.focus();
		await userEvent.keyboard('15');
		year!.focus();
		await userEvent.keyboard('2027');
		await expect.poll(() => text('first-value')).toBe('2027-03-15');
	});

	it('holds a range picker inside a dialog the same way', async () => {
		await render(ContextsTest, { variant: 'range-dialog' });
		await userEvent.click(button('Open dialog'));
		await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull();
		await userEvent.click(button('Open range'));
		await expect.poll(() => cell('2026-02-10')).not.toBeNull();
		await userEvent.click(cell('2026-02-17')!);
		await userEvent.click(cell('2026-02-19')!);
		await expect.poll(() => text('range-value')).toBe('2026-02-17/2026-02-19');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
	});
});

describe('Picker in a Drawer', () => {
	async function openDrawer() {
		await userEvent.click(button('Open drawer'));
		await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull();
	}

	it('opens the calendar and Escape closes the calendar before the drawer', async () => {
		await render(ContextsTest, { variant: 'drawer' });
		await openDrawer();
		await userEvent.click(button('Open Date'));
		await expect.poll(() => document.querySelectorAll('[role="dialog"]').length).toBe(2);
		await expect.poll(() => document.activeElement).toBe(cell('2026-02-10'));

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[aria-label="Date calendar"]')).toBeNull();
		expect(document.querySelector('[role="dialog"][aria-labelledby]')).not.toBeNull();
		await expect.poll(() => document.activeElement).toBe(button('Open Date'));

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('selects a day with a click and keeps the drawer open', async () => {
		await render(ContextsTest, { variant: 'drawer' });
		await openDrawer();
		await userEvent.click(button('Open Date'));
		await expect.poll(() => cell('2026-02-14')).not.toBeNull();
		await userEvent.click(cell('2026-02-14')!);
		await expect.poll(() => text('first-value')).toBe('2026-02-14');
		expect(document.querySelector('[role="dialog"][aria-labelledby]')).not.toBeNull();
	});

	it('does not close the drawer when the user moves to the next month in the calendar', async () => {
		await render(ContextsTest, { variant: 'drawer' });
		await openDrawer();
		await userEvent.click(button('Open Date'));
		await expect.poll(() => cell('2026-02-10')).not.toBeNull();
		await userEvent.click(
			document.querySelector<HTMLElement>('[aria-label="Date calendar"] [aria-label="Next page"]')!
		);
		await expect.poll(() => cell('2026-03-10')).not.toBeNull();
		expect(document.querySelector('[role="dialog"][aria-labelledby]')).not.toBeNull();
	});
});
