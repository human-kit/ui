import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import SchedulerKeptTest from './scheduler-kept-test.svelte';

const firstDay = () =>
	document.querySelector<HTMLElement>('[data-scheduler-column]')?.dataset.date ?? '';

describe('Scheduler.Root, with props in a spread', () => {
	it('keeps the date that the user chose when another prop changes', async () => {
		await render(SchedulerKeptTest);
		const start = firstDay();
		await userEvent.click(page.getByRole('button', { name: 'Next', exact: true }));
		const moved = firstDay();
		expect(moved).not.toBe(start);

		await userEvent.click(page.getByRole('button', { name: 'Change a prop', exact: true }));
		expect(firstDay()).toBe(moved);
	});
});
