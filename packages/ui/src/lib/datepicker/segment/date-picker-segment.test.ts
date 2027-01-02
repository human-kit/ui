import { describe, it, expect, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DatePickerTest from '../root/date-picker-test.svelte';
import DatePickerEmptyTest from '../root/date-picker-empty-test.svelte';
import DatePickerLocaleTest from '../root/date-picker-locale-test.svelte';
import DatePickerLocaleTypingTest from '../root/date-picker-locale-typing-test.svelte';
import DatePickerBindableTest from '../root/date-picker-bindable-test.svelte';

function getSegment(type: 'day' | 'month' | 'year') {
	const elements = document.querySelectorAll<HTMLElement>(
		`[role="spinbutton"][data-type="${type}"]`
	);
	const element = elements.item(elements.length - 1);
	if (!element) {
		throw new Error(`Segment "${type}" was not rendered.`);
	}

	return {
		element: () => element,
		click: () => element.click()
	};
}

function getEditableSegmentOrder(): Array<'day' | 'month' | 'year'> {
	return Array.from(document.querySelectorAll<HTMLElement>('[role="spinbutton"][data-type]'))
		.map((element) => element.getAttribute('data-type'))
		.filter(
			(type): type is 'day' | 'month' | 'year' =>
				type === 'day' || type === 'month' || type === 'year'
		);
}

describe('DatePicker.Segment', () => {
	afterEach(() => {
		const dialogs = document.querySelectorAll('[role="dialog"]');
		dialogs.forEach((dialog) => dialog.remove());
	});

	it('renders literal separators as non-interactive elements', async () => {
		await render(DatePickerTest);
		const literal = document.querySelector('[data-type="literal"]');

		expect(literal).toBeTruthy();
		expect(literal?.tagName.toLowerCase()).toBe('span');
	});

	it('exposes spinbutton ARIA contract', async () => {
		await render(DatePickerTest);
		const monthSegment = getSegment('month');

		expect(monthSegment.element()?.getAttribute('aria-valuemin')).toBe('1');
		expect(monthSegment.element()?.getAttribute('aria-valuemax')).toBe('12');
		expect(monthSegment.element()?.getAttribute('aria-valuenow')).toBe('2');
		expect(monthSegment.element()?.getAttribute('aria-valuetext')).toContain('February');
		expect(monthSegment.element()?.getAttribute('aria-labelledby')).toBeNull();
		expect(monthSegment.element()?.getAttribute('aria-label')).toMatch(/month/i);
	});

	it('announces a localized "Empty" for placeholder segments instead of the raw placeholder', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');
		const monthSegment = getSegment('month');
		const yearSegment = getSegment('year');

		expect(daySegment.element()?.getAttribute('data-placeholder')).toBe('true');
		expect(daySegment.element()?.getAttribute('aria-valuetext')).toBe('Empty');
		expect(monthSegment.element()?.getAttribute('aria-valuetext')).toBe('Empty');
		expect(yearSegment.element()?.getAttribute('aria-valuetext')).toBe('Empty');
	});

	it('derives day aria-valuemax from the draft month and year', async () => {
		await render(DatePickerTest);
		const daySegment = getSegment('day');
		const monthSegment = getSegment('month');

		// February 2026 has 28 days.
		expect(daySegment.element()?.getAttribute('aria-valuemax')).toBe('28');

		// Clearing the month falls back to the static maximum.
		monthSegment.element()?.focus();
		await userEvent.keyboard('{Delete}');
		await expect.poll(() => daySegment.element()?.getAttribute('aria-valuemax')).toBe('31');
	});

	it('sets focused state when a segment receives focus', async () => {
		await render(DatePickerTest);
		const monthSegment = getSegment('month');

		monthSegment.element()?.focus();
		await expect.poll(() => monthSegment.element()?.getAttribute('data-focused')).toBe('true');
	});

	it('moves to the segment at the side of the arrow in RTL layouts', async () => {
		const previousDir = document.documentElement.dir;
		document.documentElement.dir = 'rtl';

		try {
			await render(DatePickerTest);
			// The digits of a date keep their order from left to right in a right-to-left page.
			const [left, right] = [
				...document.querySelectorAll<HTMLElement>('[data-date-picker-segment]')
			].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);

			left.focus();
			await userEvent.keyboard('{ArrowRight}');
			await expect.poll(() => document.activeElement).toBe(right);
			await userEvent.keyboard('{ArrowLeft}');
			await expect.poll(() => document.activeElement).toBe(left);
		} finally {
			document.documentElement.dir = previousDir;
		}
	});

	it('sets data-focus-visible on keyboard interaction', async () => {
		await render(DatePickerTest);
		const monthSegment = getSegment('month');

		monthSegment.element()?.focus();
		await userEvent.keyboard('{ArrowUp}');

		await expect
			.poll(() => monthSegment.element()?.getAttribute('data-focus-visible'))
			.toBe('true');
	});

	it('toggles root data-focus-within when focus enters and leaves date picker', async () => {
		const screen = await render(DatePickerTest);
		const monthSegment = getSegment('month');
		const outsideButton = screen.getByTestId('outside-button');

		monthSegment.element()?.focus();
		await expect.poll(() => document.querySelector('[data-focus-within="true"]')).toBeTruthy();

		outsideButton.element()?.focus();
		await expect.poll(() => document.querySelector('[data-focus-within="true"]')).toBeNull();
	});

	it('marks segment as readonly in readOnly mode', async () => {
		await render(DatePickerTest, { readonly: true });
		const monthSegment = getSegment('month');

		expect(monthSegment.element()?.getAttribute('aria-readonly')).toBe('true');
		expect(monthSegment.element()?.getAttribute('contenteditable')).toBe('false');
	});

	it('disables segment interaction in disabled mode', async () => {
		await render(DatePickerTest, { disabled: true });
		const monthSegment = getSegment('month');

		expect(monthSegment.element()?.getAttribute('aria-disabled')).toBe('true');
		expect(monthSegment.element()?.getAttribute('tabindex')).toBe('-1');
	});

	it('does not set focus states when clicking a disabled segment', async () => {
		await render(DatePickerTest, { disabled: true });
		const monthSegment = getSegment('month');

		monthSegment
			.element()
			?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
		monthSegment
			.element()
			?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		expect(monthSegment.element()?.getAttribute('data-focused')).toBeNull();
		expect(document.activeElement).not.toBe(monthSegment.element());
		expect(document.querySelector('[data-focus-within="true"]')).toBeNull();
	});

	it('clears native focus if a disabled segment receives focus programmatically', async () => {
		await render(DatePickerTest, { disabled: true });
		const monthSegment = getSegment('month');

		monthSegment.element()?.focus();

		await expect.poll(() => document.activeElement).not.toBe(monthSegment.element());
		expect(monthSegment.element()?.getAttribute('data-focused')).toBeNull();
		expect(monthSegment.element()?.getAttribute('data-focus-visible')).toBeNull();
		expect(document.querySelector('[data-focus-within="true"]')).toBeNull();
	});

	it('focuses segment immediately on click', async () => {
		await render(DatePickerTest);
		const monthSegment = getSegment('month');

		await monthSegment.click();
		expect(document.activeElement).toBe(monthSegment.element());
	});

	it('increments segment value with ArrowUp', async () => {
		await render(DatePickerTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('{ArrowUp}');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2026-02-11');
	});

	it('increments year segment value with ArrowUp', async () => {
		await render(DatePickerTest);
		const yearSegment = getSegment('year');

		yearSegment.element()?.focus();
		await userEvent.keyboard('{ArrowUp}');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2027-02-10');
	});

	it('supports Home and End keys for boundaries', async () => {
		await render(DatePickerTest);
		const monthSegment = getSegment('month');

		monthSegment.element()?.focus();
		await userEvent.keyboard('{Home}');
		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2026-01-10');

		await userEvent.keyboard('{End}');
		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2026-12-10');
	});

	it('clears committed value when draft becomes incomplete', async () => {
		await render(DatePickerBindableTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}');
		await userEvent.keyboard('{Backspace}');

		await expect
			.poll(() => document.querySelector('[data-testid="bind-value"]')?.textContent)
			.toBe('');
	});

	it('supports PageUp and PageDown steps', async () => {
		await render(DatePickerTest);
		const yearSegment = getSegment('year');

		yearSegment.element()?.focus();
		await userEvent.keyboard('{PageUp}');
		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2036-02-10');

		await userEvent.keyboard('{PageDown}');
		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2026-02-10');
	});

	it('clears segment with Delete', async () => {
		await render(DatePickerTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('{Delete}');
		expect(daySegment.element()?.textContent).toBe('1');
	});

	it('removes one character with Backspace', async () => {
		await render(DatePickerTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}');
		expect(daySegment.element()?.textContent).toBe('1');
	});

	it('does not commit full date when only one segment is edited', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('1');
		await userEvent.keyboard('5');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('');
	});

	it('auto-advances focus when a segment is completed', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('1');
		await userEvent.keyboard('5');

		expect(document.activeElement?.getAttribute('data-type')).not.toBe('day');
	});

	it('auto-advances when entering 01 in day segment', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('0');
		await userEvent.keyboard('1');

		expect(daySegment.element()?.textContent).toBe('1');
		expect(document.activeElement?.getAttribute('data-type')).toBe('month');
	});

	it('auto-advances day on first digit when second digit cannot be valid', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('7');

		expect(daySegment.element()?.textContent).toBe('7');
		expect(document.activeElement?.getAttribute('data-type')).toBe('month');
	});

	it('auto-advances month on first digit when second digit cannot be valid', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('7');
		await userEvent.keyboard('8');

		expect(document.activeElement?.getAttribute('data-type')).toBe('year');
	});

	it('prevents impossible two-digit month/day typing by auto-completing first digit', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');
		const monthSegment = getSegment('month');

		monthSegment.element()?.focus();
		await userEvent.keyboard('3');
		await userEvent.keyboard('0');
		expect(monthSegment.element()?.textContent).toBe('3');

		daySegment.element()?.focus();
		await userEvent.keyboard('9');
		await userEvent.keyboard('9');
		expect(daySegment.element()?.textContent).toBe('9');
	});

	it('starts a new day entry when the appended digit would overflow the maximum', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('3');
		await userEvent.keyboard('5');

		// 35 overflows the day maximum, so 5 starts a new entry instead of
		// silently clamping to 31 (React Aria behavior).
		expect(daySegment.element()?.textContent).toBe('5');
		expect(document.activeElement?.getAttribute('data-type')).toBe('month');
	});

	it('starts a new month entry when the appended digit would overflow the maximum', async () => {
		await render(DatePickerEmptyTest);
		const monthSegment = getSegment('month');

		monthSegment.element()?.focus();
		await userEvent.keyboard('1');
		await userEvent.keyboard('3');

		// 13 overflows the month maximum, so 3 starts a new entry instead of
		// silently clamping to 12.
		expect(monthSegment.element()?.textContent).toBe('3');
		expect(document.activeElement?.getAttribute('data-type')).toBe('year');
	});

	it('takes both digits of a day the month in the field does not have', async () => {
		await render(DatePickerTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('2');
		await userEvent.keyboard('9');

		// The field holds February 2026, but the user can be about to type another month.
		expect(daySegment.element()?.textContent).toBe('29');
	});

	it('keeps the typed day when a typed month does not have it', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');
		const monthSegment = getSegment('month');
		const yearSegment = getSegment('year');

		daySegment.element()?.focus();
		await userEvent.keyboard('3');
		await userEvent.keyboard('1');
		await userEvent.keyboard('/');
		await userEvent.keyboard('1');
		await userEvent.keyboard('/');
		await userEvent.keyboard('2');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2000-01-31');

		monthSegment.element()?.focus();
		await userEvent.keyboard('2');

		// 31/02 does not exist: the value goes, and the day stays as the user wrote it.
		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('');
		expect(daySegment.element()?.textContent).toBe('31');
		expect(monthSegment.element()?.textContent).toBe('2');
		expect(yearSegment.element()?.textContent).toBe('2000');
	});

	it('commits value when all segments become valid', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');
		const monthSegment = getSegment('month');
		const yearSegment = getSegment('year');

		daySegment.element()?.focus();
		await userEvent.keyboard('0');
		await userEvent.keyboard('1');

		monthSegment.element()?.focus();
		await userEvent.keyboard('0');
		await userEvent.keyboard('1');

		yearSegment.element()?.focus();
		await userEvent.keyboard('2');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2000-01-01');
	});

	it('commits 20/01/2000 when typing in day-first locale', async () => {
		await render(DatePickerLocaleTypingTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('2');
		await userEvent.keyboard('0');
		await userEvent.keyboard('/');
		await userEvent.keyboard('1');
		await userEvent.keyboard('/');
		await userEvent.keyboard('2');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2000-01-20');
	});

	it('keeps focus on year after completion and loops typing instead of focusing trigger', async () => {
		await render(DatePickerLocaleTypingTest);
		const daySegment = getSegment('day');
		const yearSegment = getSegment('year');

		daySegment.element()?.focus();
		await userEvent.keyboard('2');
		await userEvent.keyboard('0');
		await userEvent.keyboard('/');
		await userEvent.keyboard('1');
		await userEvent.keyboard('/');
		await userEvent.keyboard('2');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');

		expect(document.activeElement?.getAttribute('data-type')).toBe('year');
		await userEvent.keyboard('3');
		expect(document.activeElement?.getAttribute('data-type')).toBe('year');
		expect(yearSegment.element()?.textContent).toBe('3');
	});

	it('commits 2/1/2 as 0002-01-02 in day-first locale', async () => {
		await render(DatePickerLocaleTypingTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('2');
		await userEvent.keyboard('/');
		await userEvent.keyboard('1');
		await userEvent.keyboard('/');
		await userEvent.keyboard('2');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('0002-01-02');
	});

	it('shows segments with minimal digits after committing a valid date', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');
		const monthSegment = getSegment('month');
		const yearSegment = getSegment('year');

		daySegment.element()?.focus();
		await userEvent.keyboard('0');
		await userEvent.keyboard('2');
		await userEvent.keyboard('/');
		await userEvent.keyboard('0');
		await userEvent.keyboard('1');
		await userEvent.keyboard('/');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');
		await userEvent.keyboard('0');
		await userEvent.keyboard('2');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('0002-01-02');

		expect(daySegment.element()?.textContent).toBe('2');
		expect(monthSegment.element()?.textContent).toBe('1');
		expect(yearSegment.element()?.textContent).toBe('2');
	});

	it('moves focus to previous segment on backspace when current segment is empty', async () => {
		await render(DatePickerTest);
		const yearSegment = getSegment('year');
		const segmentOrder = getEditableSegmentOrder();
		const yearIndex = segmentOrder.indexOf('year');
		const expectedPreviousType = yearIndex > 0 ? segmentOrder[yearIndex - 1] : 'year';

		yearSegment.element()?.focus();
		await userEvent.keyboard('{Backspace}');
		await userEvent.keyboard('{Backspace}');
		await userEvent.keyboard('{Backspace}');
		await userEvent.keyboard('{Backspace}');
		await userEvent.keyboard('{Backspace}');

		expect(document.activeElement?.getAttribute('data-type')).toBe(expectedPreviousType);
	});

	it('cancels selectstart on placeholder segment', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');
		const event = new Event('selectstart', { cancelable: true });

		const wasNotCanceled = daySegment.element()?.dispatchEvent(event);

		expect(wasNotCanceled).toBe(false);
	});

	it('does not prevent default for browser shortcuts like Ctrl+C', async () => {
		await render(DatePickerTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		const event = new KeyboardEvent('keydown', {
			key: 'c',
			ctrlKey: true,
			bubbles: true,
			cancelable: true
		});
		const wasNotCanceled = daySegment.element()?.dispatchEvent(event);

		expect(wasNotCanceled).toBe(true);
	});

	it('does not prevent default for Escape so an enclosing popover can close', async () => {
		await render(DatePickerTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		const event = new KeyboardEvent('keydown', {
			key: 'Escape',
			bubbles: true,
			cancelable: true
		});
		const wasNotCanceled = daySegment.element()?.dispatchEvent(event);

		expect(wasNotCanceled).toBe(true);
	});

	it('ignores digits typed while a modifier key is held', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		const event = new KeyboardEvent('keydown', {
			key: '5',
			ctrlKey: true,
			bubbles: true,
			cancelable: true
		});
		const wasNotCanceled = daySegment.element()?.dispatchEvent(event);

		expect(wasNotCanceled).toBe(true);
		expect(daySegment.element()?.getAttribute('data-placeholder')).toBe('true');
	});

	it('routes beforeinput insertText digits to segment typing', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		const event = new InputEvent('beforeinput', {
			inputType: 'insertText',
			data: '5',
			bubbles: true,
			cancelable: true
		});
		const wasNotCanceled = daySegment.element()?.dispatchEvent(event);

		expect(wasNotCanceled).toBe(false);
		await expect.poll(() => daySegment.element()?.textContent).toBe('5');
	});

	it('blocks non-insertText beforeinput without mutating the segment', async () => {
		await render(DatePickerEmptyTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		const event = new InputEvent('beforeinput', {
			inputType: 'insertFromPaste',
			data: '12',
			bubbles: true,
			cancelable: true
		});
		const wasNotCanceled = daySegment.element()?.dispatchEvent(event);

		expect(wasNotCanceled).toBe(false);
		expect(daySegment.element()?.getAttribute('data-placeholder')).toBe('true');
	});

	// The modality can change while the element already holds focus, and no focus event fires
	// to report it. A key that the component ignores must bring the ring back, the same as in
	// React Aria and Base UI.
	it('shows the focus ring when a key press follows a pointer press', async () => {
		await render(DatePickerTest);
		const segment = getSegment('day').element();

		await userEvent.click(segment);
		await expect.poll(() => segment.getAttribute('data-focused')).toBe('true');
		expect(segment.getAttribute('data-focus-visible')).toBeNull();

		await userEvent.keyboard('{F9}');
		await expect.poll(() => segment.getAttribute('data-focus-visible')).toBe('true');
	});

	it('steps an empty year from the year of the user, not from the one of UTC', async () => {
		// The browser of the tests is in UTC. Here it is 1 January for the user, and not for UTC yet.
		vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T12:00:00Z') });
		const localYear = vi.spyOn(Date.prototype, 'getFullYear').mockReturnValue(2027);
		try {
			await render(DatePickerEmptyTest);
			const year = getSegment('year').element();
			year.focus();
			await userEvent.keyboard('{ArrowUp}{ArrowDown}');
			await expect.poll(() => year.textContent).toBe('2027');
		} finally {
			localYear.mockRestore();
			vi.useRealTimers();
		}
	});

	// The value is a date of the Gregorian calendar, in each locale.
	it('names the Gregorian month in a locale that has another calendar', async () => {
		await render(DatePickerLocaleTest, { locale: 'fa-IR', defaultValue: '2026-01-05' });
		expect(getSegment('month').element().getAttribute('aria-valuetext')).toBe('1 - ژانویه');
	});

	it('has the three segments in a locale with a calendar that has no number for the year', async () => {
		await render(DatePickerLocaleTest, { locale: 'zh-CN-u-ca-chinese' });
		const types = [...document.querySelectorAll<HTMLElement>('[role="spinbutton"]')].map(
			(segment) => segment.dataset.type
		);
		expect(types).toEqual(['year', 'month', 'day']);
	});
});
