import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TimePickerTest from './time-picker-test.svelte';
import TimePickerBindableTest from './time-picker-bindable-test.svelte';

const segment = (type: 'hour' | 'minute') =>
	document.querySelector<HTMLElement>(`[role="spinbutton"][data-type="${type}"]`)!;
const group = () => document.querySelector<HTMLElement>('[aria-label="Time input"]')!;
const published = () => document.querySelector('[data-testid="time-picker-value"]')!.textContent;
const bound = () => document.querySelector('[data-testid="bind-value"]')!.textContent;
const changes = () => document.querySelector('[data-testid="bind-changes"]')!.textContent;
const shown = () =>
	[segment('hour'), segment('minute')]
		.map((element) => element.textContent!.padStart(2, '0'))
		.join(':');

async function typeTime(hour: string, minute: string) {
	segment('hour').focus();
	await userEvent.keyboard(hour);
	segment('minute').focus();
	await userEvent.keyboard(minute);
}

const bounds = { minValue: '09:00', maxValue: '17:00' };

describe('TimePicker typed outside the limits', () => {
	it.each([
		['2300', '23', '00'],
		['0815', '08', '15'],
		['1730', '17', '30']
	])('keeps %s as typed, marks it invalid, and publishes no value', async (_name, hour, minute) => {
		await render(TimePickerTest, bounds);
		await typeTime(hour, minute);
		await userEvent.tab();
		expect(shown()).toBe(`${hour}:${minute}`);
		expect(published()).toBe('');
		expect(group().getAttribute('data-invalid')).toBe('true');
		expect(group().getAttribute('aria-invalid')).toBe('true');
		expect(segment('hour').getAttribute('aria-invalid')).toBe('true');
		expect(segment('minute').getAttribute('aria-invalid')).toBe('true');
	});

	it.each([
		['0900', '09:00'],
		['1700', '17:00'],
		['1245', '12:45']
	])('accepts %s inside the limits', async (digits, expected) => {
		await render(TimePickerTest, bounds);
		await typeTime(digits.slice(0, 2), digits.slice(2));
		await expect.poll(published).toBe(expected);
		expect(group().hasAttribute('data-invalid')).toBe(false);
		expect(segment('hour').hasAttribute('aria-invalid')).toBe(false);
	});

	it('publishes a valid time again when the user fixes the text', async () => {
		await render(TimePickerTest, bounds);
		await typeTime('23', '00');
		expect(published()).toBe('');
		segment('hour').focus();
		await userEvent.keyboard('10');
		await expect.poll(published).toBe('10:00');
		expect(group().hasAttribute('data-invalid')).toBe(false);
	});

	it('keeps a first digit that waits for its pair as typed when the segment is left', async () => {
		await render(TimePickerTest, bounds);
		segment('hour').focus();
		await userEvent.keyboard('1');
		segment('minute').focus();
		expect(segment('hour').textContent).toBe('01');
		await expect.poll(published).toBe('');
		expect(group().getAttribute('data-invalid')).toBe('true');
	});

	it('still completes a two-digit hour that starts below the minimum', async () => {
		await render(TimePickerTest, { minValue: '10:00', maxValue: '20:00' });
		segment('hour').focus();
		await userEvent.keyboard('19');
		await expect.poll(published).toBe('19:30');
	});

	it('does not submit a typed time that is out of the limits', async () => {
		await render(TimePickerTest, { ...bounds, inputName: 'start_time', inputId: 'start_time' });
		const form = document.createElement('form');
		const input = document.getElementById('start_time')!;
		input.parentElement!.insertBefore(form, input);
		form.append(input);
		await typeTime('23', '00');
		expect(new FormData(form).get('start_time')).toBe('');
		await typeTime('10', '15');
		await expect.poll(() => new FormData(form).get('start_time')).toBe('10:15');
	});
});

describe('TimePicker steps keep the limits', () => {
	it('stops the arrows, Home, and End at the limits', async () => {
		await render(TimePickerTest, { defaultValue: '12:30', ...bounds });
		segment('hour').focus();
		await userEvent.keyboard('{End}');
		await expect.poll(published).toBe('17:00');
		await userEvent.keyboard('{Home}');
		await expect.poll(published).toBe('09:00');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(published).toBe('09:00');
	});

	it('lands inside the limits when the user steps from an invalid time', async () => {
		await render(TimePickerTest, bounds);
		await typeTime('23', '10');
		expect(published()).toBe('');
		segment('hour').focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(published).toBe('17:00');
		expect(group().hasAttribute('data-invalid')).toBe(false);
	});

	it('keeps the step of the minutes when the user types a minute', async () => {
		await render(TimePickerTest, { defaultValue: '10:00', ...bounds, minuteStep: 15 });
		segment('minute').focus();
		await userEvent.keyboard('17');
		await expect.poll(published).toBe('10:15');
	});
});

describe('TimePicker with a time of the application outside the limits', () => {
	it('shows the time, marks it invalid, and keeps it in the binding', async () => {
		await render(TimePickerBindableTest, { ...bounds, initialValue: '18:30' });
		expect(bound()).toBe('18:30');
		expect(shown()).toBe('18:30');
		expect(group().getAttribute('data-invalid')).toBe('true');
		expect(segment('hour').getAttribute('aria-invalid')).toBe('true');
		// Wait for the effects of the first render: nothing writes to the binding and nothing reports.
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(bound()).toBe('18:30');
		expect(changes()).toBe('0');
	});

	it('does the same for a time that the application sets later', async () => {
		await render(TimePickerBindableTest, { ...bounds, externalValue: '23:45' });
		(document.querySelector('[data-testid="set-external"]') as HTMLElement).click();
		await expect.poll(shown).toBe('23:45');
		expect(bound()).toBe('23:45');
		expect(group().getAttribute('data-invalid')).toBe('true');
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(bound()).toBe('23:45');
		expect(changes()).toBe('0');
	});

	it('moves into the limits with the wheel, and the wheel does not offer a time outside them', async () => {
		await render(TimePickerBindableTest, { ...bounds, initialValue: '18:30' });
		await userEvent.click(
			Array.from(document.querySelectorAll('button')).find(
				(element) => element.textContent?.trim() === 'Open time picker'
			)!
		);
		await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull();
		const hourColumn = document.querySelector<HTMLElement>('[role="dialog"] [role="spinbutton"]')!;
		const item = (hour: string) =>
			hourColumn.querySelector<HTMLElement>(`[data-wheel-item][data-value="${hour}"]`)!;
		expect(item('18').getAttribute('data-disabled')).toBe('true');
		expect(item('16').hasAttribute('data-disabled')).toBe(false);
		item('16').click();
		await expect.poll(bound).toBe('16:30');
		expect(group().hasAttribute('data-invalid')).toBe(false);
		expect(changes()).toBe('1');
	});

	it('writes a time that the user types over the time of the application', async () => {
		await render(TimePickerBindableTest, { ...bounds, initialValue: '18:30' });
		segment('hour').focus();
		await userEvent.keyboard('11');
		await expect.poll(bound).toBe('11:30');
		expect(changes()).toBe('1');
	});
});

describe('TimePicker hour text', () => {
	it('is the same text in the field and in the wheel', async () => {
		await render(TimePickerTest, { defaultValue: '09:05' });
		await userEvent.click(
			Array.from(document.querySelectorAll('button')).find(
				(element) => element.textContent?.trim() === 'Open time picker'
			)!
		);
		await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull();
		const hourColumn = document.querySelector<HTMLElement>('[role="dialog"] [role="spinbutton"]')!;
		const selected = hourColumn.querySelector<HTMLElement>('[data-wheel-item][data-value="9"]')!;
		expect(selected.textContent?.trim()).toBe(segment('hour').textContent);
		expect(segment('hour').textContent).toBe('09');
	});
});

describe('TimePicker.Axis', () => {
	it('draws a band inside the clock, over the columns', async () => {
		await render(TimePickerTest, { showAxis: true });
		await userEvent.click(
			Array.from(document.querySelectorAll('button')).find(
				(element) => element.textContent?.trim() === 'Open time picker'
			)!
		);
		await expect
			.poll(() => document.querySelector('[data-clock] [data-clock-axis]'))
			.not.toBeNull();
		const clock = document.querySelector<HTMLElement>('[data-clock]')!;
		expect(clock.classList.contains('relative')).toBe(true);
		expect(document.querySelector('[data-clock-axis]')!.getAttribute('aria-hidden')).toBe('true');
	});
});
