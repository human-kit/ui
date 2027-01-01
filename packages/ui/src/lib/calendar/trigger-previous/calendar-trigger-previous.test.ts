import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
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

	it('localizes the default aria-label in Spanish through LocaleProvider', async () => {
		const screen = await render(CalendarRootTest, { locale: 'es' });
		const previousButton = screen.getByRole('button', { name: 'Página anterior' });

		await expect.element(previousButton).toHaveAttribute('aria-label', 'Página anterior');
	});
});
