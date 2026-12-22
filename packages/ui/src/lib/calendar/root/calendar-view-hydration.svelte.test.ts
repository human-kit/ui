import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import CalendarViewTest from './calendar-view-test.svelte';

const FIXTURE = 'src/lib/calendar/root/calendar-view-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

async function hydrateWith(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	const page = target;
	const trigger = page.querySelector('[data-calendar-view-trigger]');
	const warn = vi.spyOn(console, 'warn');
	const error = vi.spyOn(console, 'error');
	try {
		app = hydrate(CalendarViewTest, { target: page, props });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
		expect(error).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
		error.mockRestore();
	}
	expect(page.querySelector('[data-calendar-view-trigger]')).toBe(trigger);
	return page;
}

describe('Calendar view, hydrated', () => {
	it('keeps the server markup of the days, then opens the years from the trigger', async () => {
		const page = await hydrateWith({ defaultValue: '2026-02-10' });
		const trigger = page.querySelector<HTMLButtonElement>('[data-calendar-view-trigger]')!;
		expect(trigger.textContent?.trim()).toBe('February 2026');
		trigger.click();
		flushSync();
		await expect.poll(() => page.querySelector('[data-calendar-years]')).not.toBeNull();
		expect(page.querySelector('[data-calendar-grid]')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(page.querySelector('[data-year="2026"]'));
	});

	it('hydrates a calendar that starts in the years, with the current year centred', async () => {
		const page = await hydrateWith({ defaultValue: '2000-02-10', initialView: 'years' });
		const list = page.querySelector<HTMLElement>('[data-calendar-years]')!;
		const cell = page.querySelector<HTMLElement>('[data-year="2000"]')!;
		expect(cell.getAttribute('tabindex')).toBe('0');
		const listBox = list.getBoundingClientRect();
		const cellBox = cell.getBoundingClientRect();
		expect(list.scrollTop).toBeGreaterThan(0);
		expect(
			Math.abs(cellBox.top + cellBox.height / 2 - (listBox.top + listBox.height / 2))
		).toBeLessThan(cellBox.height);
	});

	it('hydrates the month view in another locale', async () => {
		const page = await hydrateWith({
			defaultValue: '2026-02-10',
			locale: 'fr-FR',
			initialView: 'months'
		});
		expect(page.querySelector('[data-month="2026-02"]')?.getAttribute('aria-label')).toBe(
			'février 2026'
		);
	});
});
