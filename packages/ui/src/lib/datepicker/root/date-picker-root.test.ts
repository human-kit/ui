import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DatePickerTest from './date-picker-test.svelte';
import DatePickerBindableTest from './date-picker-bindable-test.svelte';
import DatePickerBindableEmptyTest from './date-picker-bindable-empty-test.svelte';
import DatePickerOpenCancelTest from './date-picker-open-cancel-test.svelte';
import DatePickerLocaleTest from './date-picker-locale-test.svelte';
import {
	expectFocusVisibleImpliesFocusWithin,
	expectNoFalseFocusAttributes
} from '../../test-utils/focus-contract.js';

function getSegment(type: 'day' | 'month' | 'year') {
	const element = document.querySelector<HTMLElement>(`[role="spinbutton"][data-type="${type}"]`);
	if (!element) {
		throw new Error(`Segment "${type}" was not rendered.`);
	}

	return {
		element: () => element,
		click: () => element.click()
	};
}

function getGridCellByDate(date: string) {
	const element = document.querySelector<HTMLElement>(`[role="gridcell"][data-date="${date}"]`);
	if (!element) {
		throw new Error(`Grid cell "${date}" was not rendered.`);
	}

	// The clickable handler lives on the inner `[role="button"]` div, not on the
	// `[role="gridcell"]` td. A .click() on the td would not reach that handler,
	// so delegate the click to the inner interactive element.
	const button = element.querySelector<HTMLElement>('[role="button"]') ?? element;

	return {
		element: () => element,
		click: () => button.click()
	};
}

describe('DatePicker.Root', () => {
	afterEach(() => {
		const dialogs = document.querySelectorAll('[role="dialog"]');
		dialogs.forEach((dialog) => dialog.remove());
	});

	it('exposes role="group" on the root only when it is labeled', async () => {
		await render(DatePickerTest, { rootAriaLabel: 'Appointment date' });
		const labeledRoot = document.querySelector('[aria-label="Appointment date"]');
		expect(labeledRoot?.getAttribute('role')).toBe('group');
	});

	it('renders the root without a role when it has no label', async () => {
		await render(DatePickerTest);
		const root = document.querySelector('.date-picker-input')?.parentElement;
		expect(root?.getAttribute('role')).toBeNull();
		expect(root?.getAttribute('aria-label')).toBeNull();
	});

	it('opens calendar when trigger is clicked', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		await trigger.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-open-reason"]')?.textContent)
			.toBe('trigger-press');
	});

	it('keeps focus on segment and does not open popover on segment click', async () => {
		await render(DatePickerTest);
		const monthSegment = getSegment('month');

		await monthSegment.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		expect(document.activeElement).toBe(monthSegment.element());
	});

	it('updates value when selecting a date from calendar', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		await trigger.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

		const dayCell = getGridCellByDate('2026-02-12');
		await dayCell.click();

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2026-02-12');
	});

	it('closes popover after calendar selection when closeOnSelect is true', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		await trigger.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

		await expect
			.poll(() => document.querySelector('[role="gridcell"][data-date="2026-02-14"]'))
			.toBeTruthy();
		// The clickable handler is on the inner `[role="button"]` div, not the td.
		const dayCell = document.querySelector<HTMLElement>('[role="button"][data-date="2026-02-14"]');
		expect(dayCell).toBeTruthy();
		dayCell?.click();

		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger.element());
		await expect.poll(() => trigger.element()?.getAttribute('data-focused')).toBe('true');
		await expect.poll(() => trigger.element()?.getAttribute('data-focus-visible')).toBeNull();
	});

	it('restores trigger as focus-visible when calendar selection is confirmed via keyboard', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		await trigger.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

		// The roving-focus tabindex lives on the inner `[role="button"]` day cell.
		const activeCell = document.querySelector<HTMLElement>('[role="button"][tabindex="0"]');
		expect(activeCell).toBeTruthy();
		activeCell?.focus();
		await userEvent.keyboard('{ArrowRight}');
		await userEvent.keyboard('{Enter}');

		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger.element());
		await expect.poll(() => trigger.element()?.getAttribute('data-focused')).toBe('true');
		await expect.poll(() => trigger.element()?.getAttribute('data-focus-visible')).toBe('true');
	});

	it('returns the focus to the trigger after an outside press on nothing focusable', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });
		const outside = screen.getByTestId('date-picker-value');

		await trigger.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

		// Dispatched by hand: the calendar is modal, thus the page is inert to the pointer of the
		// test runner. Nothing outside a modal popover can take the focus, so every outside
		// press is a press on nothing focusable.
		outside
			.element()
			?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));

		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		// A press on the background leaves the focus on the body, and a keyboard user would
		// have nowhere to continue from.
		await expect.poll(() => document.activeElement).toBe(trigger.element());
		expect(trigger.element()?.getAttribute('data-focused')).toBe('true');
		expect(trigger.element()?.getAttribute('data-focus-visible')).toBeNull();
	});

	it('clears active segment focused state when focus moves outside date picker', async () => {
		const screen = await render(DatePickerTest);
		const monthSegment = getSegment('month');
		const outsideButton = screen.getByTestId('outside-button');

		monthSegment.element()?.focus();
		await expect.poll(() => monthSegment.element()?.getAttribute('data-focused')).toBe('true');

		outsideButton.element()?.focus();
		await expect.poll(() => monthSegment.element()?.getAttribute('data-focused')).toBeNull();
	});

	it('does not open calendar or allow value changes in readOnly mode', async () => {
		await render(DatePickerTest, { readonly: true });
		expect(document.querySelector('button[aria-haspopup="dialog"]')).toBeNull();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('');
	});

	it('does not open calendar or edit segments when disabled', async () => {
		const screen = await render(DatePickerTest, { disabled: true });
		const trigger = screen.getByRole('button', { name: 'Open calendar' });
		const daySegment = getSegment('day');

		trigger.element()?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();

		daySegment.element()?.focus();
		await userEvent.keyboard('{ArrowUp}');
		expect(document.querySelector('[data-testid="date-picker-value"]')?.textContent).toBe('');
	});

	it('supports bind:open and bind:value updates', async () => {
		const screen = await render(DatePickerBindableTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		expect(document.querySelector('[data-testid="bind-open"]')?.textContent).toBe('false');
		expect(document.querySelector('[data-testid="bind-value"]')?.textContent).toBe('2026-02-10');

		await trigger.click();
		await expect
			.poll(() => document.querySelector('[data-testid="bind-open"]')?.textContent)
			.toBe('true');

		const dayCell = getGridCellByDate('2026-02-12');
		await dayCell.click();

		await expect
			.poll(() => document.querySelector('[data-testid="bind-value"]')?.textContent)
			.toBe('2026-02-12');
	});

	it('clears bound value when editing makes the draft invalid', async () => {
		await render(DatePickerBindableTest);
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}');
		await userEvent.keyboard('{Backspace}');
		await expect
			.poll(() => document.querySelector('[data-testid="bind-value"]')?.textContent)
			.toBe('');
	});

	it('initializes bind:value as null without emitting onChange on mount', async () => {
		await render(DatePickerBindableEmptyTest);
		await expect
			.poll(() => document.querySelector('[data-testid="bind-value-state"]')?.textContent)
			.toBe('null');
		expect(document.querySelector('[data-testid="on-change-calls"]')?.textContent).toBe('0');
	});

	it('keeps null state during invalid partial draft after null-first initialization', async () => {
		await render(DatePickerBindableEmptyTest);
		const daySegment = getSegment('day');

		expect(document.querySelector('[data-testid="bind-value-state"]')?.textContent).toBe('null');
		daySegment.element()?.focus();
		await userEvent.keyboard('1');

		await expect
			.poll(() => document.querySelector('[data-testid="bind-value-state"]')?.textContent)
			.toBe('null');
		expect(document.querySelector('[data-testid="on-change-calls"]')?.textContent).toBe('0');
	});

	it('does not auto-correct when typing a date out of range but sets invalid attributes', async () => {
		const screen = await render(DatePickerTest, {
			defaultValue: '2026-02-14',
			maxValue: '2026-02-14'
		});
		const daySegment = getSegment('day');
		const inputGroup = screen.getByRole('group', { name: 'Date input' });
		// The draft-invalid state is exposed on the root via data-invalid. The
		// input group's aria-invalid/data-invalid are consumer-controlled props and
		// are not wired to the draft in this harness, so assert against the root.
		const inputId = inputGroup.element()?.getAttribute('id') ?? '';
		const rootId = inputId.endsWith('-input') ? inputId.slice(0, -'-input'.length) : '';
		const root = rootId ? document.getElementById(rootId) : null;

		expect(root?.getAttribute('data-invalid')).toBeNull();

		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}{Backspace}15'); // 2026-02-15 is out of range

		await expect.poll(() => root?.getAttribute('data-invalid')).toBe('true');
		// No auto-correction and no snap-back: the segments keep showing 15, unchanged.
		expect(daySegment.element()?.textContent?.trim()).toBe('15');
	});

	it('publishes a typed date the bounds reject instead of clearing the value', async () => {
		// The picker used to publish `null` here while the input went on showing the typed
		// date. A consumer reading only the value saw an empty field and said "required"
		// under a date the user could see. The rejection now travels as `data-invalid`, and
		// the value says what was actually typed, so whoever owns the rule writes the message.
		await render(DatePickerTest, { defaultValue: '2026-02-14', maxValue: '2026-02-14' });
		const daySegment = getSegment('day');
		// The harness only records what `onChange` reports, so it starts empty even though
		// the picker holds `defaultValue` — which makes it the right probe here.
		const reportedValue = () =>
			document.querySelector('[data-testid="date-picker-value"]')?.textContent;

		expect(reportedValue()).toBe('');

		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}{Backspace}15'); // past maxValue

		await expect.poll(reportedValue).toBe('2026-02-15');
	});

	it('publishes a typed date the availability predicate rejects', async () => {
		// Same contract for the other way a date gets refused: a bound and a predicate differ
		// only in who decides, not in what the user sees.
		await render(DatePickerTest, {
			defaultValue: '2026-02-14',
			isDateUnavailable: (date: string) => date === '2026-02-15'
		});
		const daySegment = getSegment('day');

		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}{Backspace}15');

		await expect
			.poll(() => document.querySelector('[data-testid="date-picker-value"]')?.textContent)
			.toBe('2026-02-15');
	});

	it('still clears the value while the segments spell no date at all', async () => {
		// The counterpart to the two above: half-typed really is empty, and must keep
		// clearing the value so a required-field rule can fire on it.
		await render(DatePickerTest, { defaultValue: '2026-02-14', maxValue: '2026-02-28' });
		const daySegment = getSegment('day');
		const reportedValue = () =>
			document.querySelector('[data-testid="date-picker-value"]')?.textContent;

		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}{Backspace}16');
		await expect.poll(reportedValue).toBe('2026-02-16');

		// Focus the day segment again rather than assuming where typing left it.
		// Completing a segment advances to the NEXT one, and which one that is depends
		// on the locale: day/month/year puts the caret on the month, month/day/year on
		// the year. Two backspaces empty a two-digit month, but only trim a four-digit
		// year down to `20` — so the same keystrokes cleared the value on the author's
		// machine and reported `0020-02-16` on CI.
		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}{Backspace}');

		await expect.poll(reportedValue).toBe('');
	});

	it('toggles invalid draft attributes when draft becomes invalid and valid again', async () => {
		const screen = await render(DatePickerBindableTest);
		const daySegment = getSegment('day');
		const inputGroup = screen.getByRole('group', { name: 'Date input' });
		const inputId = inputGroup.element()?.getAttribute('id') ?? '';
		const rootId = inputId.endsWith('-input') ? inputId.slice(0, -'-input'.length) : '';
		const root = rootId ? document.getElementById(rootId) : null;

		// The draft-invalid state is exposed on the root via data-invalid; the input
		// group's aria-invalid/data-invalid are consumer-controlled props not wired
		// to the draft in this harness, so the root is the source of truth here.
		expect(root?.getAttribute('data-invalid')).toBeNull();

		daySegment.element()?.focus();
		await userEvent.keyboard('{Backspace}');
		await userEvent.keyboard('{Backspace}');

		await expect.poll(() => root?.getAttribute('data-invalid')).toBe('true');
		await expect
			.poll(() => document.querySelector('[data-testid="bind-value"]')?.textContent)
			.toBe('');

		await userEvent.keyboard('1');
		await userEvent.keyboard('0');

		await expect
			.poll(() => document.querySelector('[data-testid="bind-value"]')?.textContent)
			.toBe('2026-02-10');
		await expect.poll(() => root?.getAttribute('data-invalid')).toBeNull();
	});

	it('respects onOpenChange cancellation when opening', async () => {
		const screen = await render(DatePickerOpenCancelTest, { cancelOpen: true });
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		await trigger.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('respects onOpenChange cancellation when closing', async () => {
		await render(DatePickerOpenCancelTest, { defaultOpen: true, cancelClose: true });
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
	});

	it('keeps focus contract invariant for root attributes', async () => {
		const screen = await render(DatePickerTest);
		const monthSegment = getSegment('month');
		const inputGroup = screen.getByRole('group', { name: 'Date input' });
		const outsideButton = screen.getByTestId('outside-button');
		const inputId = inputGroup.element()?.getAttribute('id') ?? '';
		const rootId = inputId.endsWith('-input') ? inputId.slice(0, -'-input'.length) : '';
		const root = rootId ? document.getElementById(rootId) : null;

		monthSegment.element()?.focus();
		await userEvent.keyboard('{ArrowUp}');
		expectFocusVisibleImpliesFocusWithin(root);

		outsideButton.element()?.focus();
		await expect.poll(() => root?.getAttribute('data-focus-within')).toBeNull();
		await expect.poll(() => root?.getAttribute('data-focus-visible')).toBeNull();
		expectFocusVisibleImpliesFocusWithin(root);
	});

	it('never sets focus data attributes to false', async () => {
		const screen = await render(DatePickerTest);
		const monthSegment = getSegment('month');
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		monthSegment.element()?.focus();
		await userEvent.keyboard('{ArrowUp}');
		await trigger.click();
		expectNoFalseFocusAttributes(document);
	});
});

describe('DatePicker placeholders by locale', () => {
	function segmentTexts(): string[] {
		return Array.from(document.querySelectorAll<HTMLElement>('[role="spinbutton"][data-type]')).map(
			(element) => element.textContent?.trim() ?? ''
		);
	}

	it('shows the Spanish letters for es-CO and keeps "Empty" for the screen reader', async () => {
		await render(DatePickerLocaleTest, { locale: 'es-CO' });

		expect(segmentTexts()).toEqual(['dd', 'mm', 'aaaa']);
		const day = document.querySelector<HTMLElement>('[role="spinbutton"][data-type="day"]');
		expect(day?.getAttribute('data-placeholder')).toBe('true');
		expect(day?.getAttribute('aria-valuetext')).toBe('Vacío');
		expect(day?.getAttribute('aria-valuenow')).toBeNull();
	});

	it.each([
		['pt-BR', ['dd', 'mm', 'aaaa']],
		['fr', ['jj', 'mm', 'aaaa']],
		['de', ['TT', 'MM', 'JJJJ']],
		['en-GB', ['dd', 'mm', 'yyyy']],
		['xx', ['mm', 'dd', 'yyyy']]
	])('shows the letters of %s', async (locale, expected) => {
		await render(DatePickerLocaleTest, { locale });
		expect(segmentTexts()).toEqual(expected);
	});

	it('changes the letters when the locale changes at runtime', async () => {
		const screen = await render(DatePickerLocaleTest, { locale: 'en-GB' });
		expect(segmentTexts()).toEqual(['dd', 'mm', 'yyyy']);

		await screen.rerender({ locale: 'fr' });
		await expect.poll(segmentTexts).toEqual(['jj', 'mm', 'aaaa']);

		await screen.rerender({ locale: 'de' });
		await expect.poll(segmentTexts).toEqual(['TT', 'MM', 'JJJJ']);
	});

	it('goes through the segments in the new order after the locale changes at runtime', async () => {
		const screen = await render(DatePickerLocaleTest, { locale: 'en-US' });
		expect(segmentTexts()).toEqual(['mm', 'dd', 'yyyy']);
		await screen.rerender({ locale: 'en-GB' });
		await expect.poll(segmentTexts).toEqual(['dd', 'mm', 'yyyy']);

		await userEvent.click(getSegment('year').element());
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(getSegment('month').element());
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(getSegment('day').element());
		await userEvent.keyboard('25122026');
		await expect.poll(segmentTexts).toEqual(['25', '12', '2026']);
	});
});
