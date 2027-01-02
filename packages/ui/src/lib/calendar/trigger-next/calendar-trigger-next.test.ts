import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from '../root/calendar-view-test.svelte';
import CalendarRootTest from '../root/calendar-root-test.svelte';

describe('Calendar.TriggerNext', () => {
	it('navigates to next page when clicked', async () => {
		const screen = await render(CalendarRootTest, { defaultValue: '2026-02-10' });
		const heading = screen.getByRole('heading');
		const nextButton = screen.getByRole('button', { name: 'Next' });

		const before = heading.element()?.textContent;
		await nextButton.click();
		const after = heading.element()?.textContent;

		expect(before).not.toEqual(after);
	});

	it('is disabled when calendar is disabled', async () => {
		const screen = await render(CalendarRootTest, { disabled: true });
		const nextButton = screen.getByRole('button', { name: 'Next' });

		await expect.element(nextButton).toBeDisabled();
	});

	it('gives the focus to the focused day when it goes to the last page', async () => {
		const screen = await render(CalendarRootTest, {
			defaultValue: '2026-02-05',
			maxValue: '2026-03-10'
		});
		const trigger = screen.getByRole('button', { name: 'Next' });
		trigger.element().focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(trigger).toBeDisabled();
		await expect.poll(() => document.activeElement?.getAttribute('data-date')).toBe('2026-03-05');
	});

	it('gives the focus to the focused month when it goes to the last year', async () => {
		const screen = await render(CalendarViewTest, {
			defaultValue: '2026-05-10',
			initialView: 'months',
			maxValue: '2027-12-31'
		});
		const trigger = screen.getByRole('button', { name: 'Next' });
		trigger.element().focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(trigger).toBeDisabled();
		await expect.poll(() => document.activeElement?.getAttribute('data-month')).toBe('2027-05');
	});

	it('localizes the default aria-label in Spanish through LocaleProvider', async () => {
		const screen = await render(CalendarRootTest, { locale: 'es' });
		const nextButton = screen.getByRole('button', { name: 'Página siguiente' });

		await expect.element(nextButton).toHaveAttribute('aria-label', 'Página siguiente');
	});
});
