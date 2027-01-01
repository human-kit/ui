import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import DatePickerViewFormTest from './date-picker-view-form-test.svelte';

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const dialog = () => find('[role="dialog"]');
const form = () => document.querySelector('form')!;
const native = () => document.querySelector<HTMLInputElement>('form input')!;
const active = () => document.activeElement as HTMLElement;
const target = () => `${dialog().querySelector('[data-view]')?.getAttribute('data-view')}`;

async function open(view: 'month' | 'year') {
	await userEvent.click(page.getByText('Open calendar'));
	await expect.poll(dialog).not.toBeNull();
	await expect.poll(() => active().dataset.date).toBeDefined();
	await userEvent.click(find(`[data-calendar-view-trigger="${view}"]`));
	await expect.poll(target).toBe(`${view}s`);
	await expect.poll(() => dialog().contains(active())).toBe(true);
}

// A message that a test leaves open takes the presses of the next one.
afterEach(async () => {
	native()?.focus();
	native()?.blur();
	await new Promise((resolve) => setTimeout(resolve, 200));
});

describe.each(['month', 'year'] as const)(
	'a form around a picker with the %s view open',
	(view) => {
		it('refuses an empty required picker, and the focus goes to the first segment', async () => {
			await render(DatePickerViewFormTest, { required: true });
			await open(view);
			// The popover is modal: the first press closes it.
			await userEvent.click(document.body, { position: { x: 1, y: 1 } });
			await expect.poll(dialog).toBeNull();
			await userEvent.click(page.getByText('Submit'));
			await expect.poll(active).toBe(find('[role="spinbutton"]'));
			expect(form().matches(':invalid')).toBe(true);
			expect(find('[data-testid="submitted"]').textContent).toBe('');
		});

		it('shows the date of a reset in the view', async () => {
			await render(DatePickerViewFormTest, { defaultValue: '1990-07-20' });
			find('[data-type="year"]').focus();
			await userEvent.keyboard('2026');
			await expect.poll(() => native().value).toBe('2026-07-20');
			await open(view);
			await expect.poll(() => active().dataset.year ?? active().dataset.month).toMatch(/^2026/);
			form().reset();
			await expect.poll(() => native().value).toBe('1990-07-20');
			expect(find('[data-calendar-view-trigger="year"]').textContent?.trim()).toBe('1990');
			const cell = view === 'year' ? '[data-year="1990"]' : '[data-month="1990-07"]';
			await expect.poll(() => find(cell)?.getAttribute('tabindex')).toBe('0');
			expect(find(cell).hasAttribute('data-selected')).toBe(true);
		});

		it('sends the date that the user reaches through the views', async () => {
			await render(DatePickerViewFormTest, { required: true });
			await open(view);
			const year = new Date().getUTCFullYear();
			if (view === 'year') await userEvent.click(find(`[data-year="${year}"]`));
			await userEvent.click(find(`[data-month="${year}-02"]`));
			await userEvent.click(find(`[role="button"][data-date="${year}-02-14"]`));
			await expect.poll(dialog).toBeNull();
			await userEvent.click(page.getByText('Submit'));
			await expect.poll(() => find('[data-testid="submitted"]').textContent).toBe(`${year}-02-14`);
		});
	}
);

it('changes no value with a key that stays down on a year', async () => {
	await render(DatePickerViewFormTest, { defaultValue: '1990-07-20' });
	await open('year');
	await userEvent.keyboard('{ArrowRight}{Enter>6/}');
	await new Promise((resolve) => setTimeout(resolve, 200));
	expect(dialog()).not.toBeNull();
	expect(native().value).toBe('1990-07-20');
	await expect.poll(() => active().dataset.month).toBe('1991-07');
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => active().dataset.date).toBe('1990-07-20');
	expect(dialog()).not.toBeNull();
	await userEvent.keyboard('{Escape}');
	await expect.poll(dialog).toBeNull();
});
