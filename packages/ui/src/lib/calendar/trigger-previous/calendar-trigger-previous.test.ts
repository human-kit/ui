import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from '../root/calendar-view-test.svelte';
import CalendarRootTest from '../root/calendar-root-test.svelte';

describe('Calendar.TriggerPrevious', () => {
	it('navigates to previous page when clicked', async () => {
		const screen = await render(CalendarRootTest, { defaultValue: '2026-02-10' });
		const heading = screen.getByRole('heading');
		const previousButton = screen.getByRole('button', { name: 'Previous' });

		const before = heading.element()?.textContent;
		await previousButton.click();
		const after = heading.element()?.textContent;

		expect(before).not.toEqual(after);
	});

	it('is disabled when calendar is disabled', async () => {
		const screen = await render(CalendarRootTest, { disabled: true });
		const previousButton = screen.getByRole('button', { name: 'Previous' });

		await expect.element(previousButton).toBeDisabled();
	});

	it('gives the focus to the focused day when it goes to the first page', async () => {
		const screen = await render(CalendarRootTest, {
			defaultValue: '2026-02-05',
			minValue: '2026-01-10'
		});
		const trigger = screen.getByRole('button', { name: 'Previous' });
		trigger.element().focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(trigger).toBeDisabled();
		await expect.poll(() => document.activeElement?.getAttribute('data-date')).toBe('2026-01-10');
	});

	it('gives the focus to the focused month when it goes to the first year', async () => {
		const screen = await render(CalendarViewTest, {
			defaultValue: '2026-05-10',
			initialView: 'months',
			minValue: '2025-01-01'
		});
		const trigger = screen.getByRole('button', { name: 'Previous' });
		trigger.element().focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(trigger).toBeDisabled();
		await expect.poll(() => document.activeElement?.getAttribute('data-month')).toBe('2025-05');
	});

	it('localizes the default aria-label in Spanish through LocaleProvider', async () => {
		const screen = await render(CalendarRootTest, { locale: 'es' });
		const previousButton = screen.getByRole('button', { name: 'Página anterior' });

		await expect.element(previousButton).toHaveAttribute('aria-label', 'Página anterior');
	});
});
