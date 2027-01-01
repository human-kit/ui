import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import ControlledDatesTest, { type PickerName } from './controlled-dates-test.svelte';

const FIRST = {
	DatePicker: '2026-02-10',
	DateRangePicker: { start: '2026-02-10', end: '2026-02-12' },
	TimePicker: '10:20'
};
const PICKERS = Object.keys(FIRST) as PickerName[];
/** The first segment of each field: a month or an hour. */
const segments = () => [...document.querySelectorAll<HTMLElement>('form [role="spinbutton"]')];
const shown = () => segments().map((segment) => segment.textContent!.trim().padStart(2, '0'));
const sent = () => [
	...new FormData(page.getByTestId('form').element() as HTMLFormElement).values()
];
const value = () => JSON.parse(page.getByTestId('value').element().textContent!);

async function settle() {
	await new Promise((resolve) => setTimeout(resolve, 30));
	await tick();
}

async function press(index: number, keys: string) {
	segments()[index].focus();
	await userEvent.keyboard(keys);
	await settle();
}

const keep = (_: unknown, now: unknown) => now;
const take = (next: unknown) => next;

async function mount(
	picker: PickerName,
	answer: (next: unknown, now: unknown) => unknown,
	more = {}
) {
	await render(ControlledDatesTest, { picker, first: FIRST[picker], answer, ...more });
	return settle();
}

describe.each(PICKERS)('%s with `controlledValue`', (picker) => {
	it('shows and sends the value of a parent that refuses a step', async () => {
		await mount(picker, keep);
		const before = [shown(), sent()];
		for (let round = 0; round < 2; round++) {
			await press(0, picker === 'DateRangePicker' ? '{ArrowDown}' : '{ArrowUp}');
			expect([shown(), sent()]).toEqual(before);
		}
	});

	it.each([true, false])(
		'shows the value of a parent that refuses a choice in the popover, `closeOnSelect` %s',
		async (closeOnSelect) => {
			await mount(picker, keep, { closeOnSelect });
			const before = [shown(), sent()];
			// The popover is out of the form.
			const wheels = () => [
				...document.querySelectorAll<HTMLElement>('[role="spinbutton"]:not(form *)')
			];
			const selected = () => [
				...Array.from(document.querySelectorAll('[role="gridcell"]'), (cell) =>
					cell.getAttribute('aria-selected')
				),
				...wheels().map((wheel) => wheel.getAttribute('aria-valuetext'))
			];
			await userEvent.click(page.getByRole('button', { name: 'Open' }));
			await settle();
			const cells = selected();
			if (picker === 'TimePicker') {
				wheels()[0].focus();
				await userEvent.keyboard('{ArrowDown}');
			} else {
				await userEvent.click(page.getByText('16', { exact: true }));
				if (picker === 'DateRangePicker')
					await userEvent.click(page.getByText('18', { exact: true }));
			}
			await settle();
			expect([shown(), sent()]).toEqual(before);
			if (selected().length) expect(selected()).toEqual(cells);
		}
	);

	it('keeps the digits while the user types, and a parent takes each value', async () => {
		await mount(picker, take);
		await press(0, picker === 'TimePicker' ? '14' : '01');
		expect(shown()[0]).toBe(picker === 'TimePicker' ? '14' : '01');
		expect(JSON.stringify(value())).toContain(picker === 'TimePicker' ? '14:20' : '2026-01-10');
		if (picker === 'TimePicker') return;
		await press(2, '2025');
		expect(shown()[2]).toBe('2025');
		expect(JSON.stringify(value())).toContain('2025-01-10');
	});

	it('keeps the other parts when the user clears one and a parent takes it', async () => {
		await mount(picker, take);
		const before = shown();
		await press(0, '{Backspace}{Backspace}');
		expect(value()).toBeNull();
		expect(shown().slice(1)).toEqual(before.slice(1));
		expect(shown()[0]).not.toBe(before[0]);
	});

	it('lets the user clear a part and type it again when a parent refuses no value', async () => {
		await mount(picker, (next, now) => next ?? now);
		await press(0, '{Backspace}{Backspace}');
		await press(0, '1');
		expect(JSON.stringify(value())).toContain(picker === 'TimePicker' ? '01:20' : '2026-01-10');
	});

	it('keeps the first digit of a number that a parent refuses until it is complete', async () => {
		// The hour 1 is too early, and the month 0 is no date.
		await mount(picker, (next, now) => (!next || next === '01:20' ? now : next));
		await press(0, picker === 'TimePicker' ? '14' : '01');
		expect(JSON.stringify(value())).toContain(picker === 'TimePicker' ? '14:20' : '2026-01-10');
	});

	it('goes back to the value of the parent when it refuses typed digits', async () => {
		await mount(picker, keep);
		const before = [shown(), sent()];
		await press(0, '1');
		await userEvent.click(page.getByRole('button', { name: 'Next' }));
		await settle();
		expect([shown(), sent()]).toEqual(before);
	});

	it('shows the value of a parent that answers later', async () => {
		const wait = () => new Promise((resolve) => setTimeout(resolve, 150));
		await mount(picker, (next) => wait().then(() => next));
		const before = shown();
		await press(0, picker === 'DateRangePicker' ? '{ArrowDown}' : '{ArrowUp}');
		expect(shown()).toEqual(before);
		await expect.poll(shown).not.toEqual(before);
		expect(sent().join()).toBe(picker === 'DateRangePicker' ? '2026-01-10,2026-02-12' : value());
	});
});
