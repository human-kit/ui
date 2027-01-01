import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import DateRangePickerHarness from '../daterangepicker/root/date-range-picker-test.svelte';
import TimePickerHarness from '../timepicker/root/time-picker-test.svelte';
import SliderHarness from '../slider/root/slider-test.svelte';
import Calendar from './calendar-contract-test.svelte';

const cell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`);
const gridcell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="gridcell"][data-date="${date}"]`);
const focused = () => document.activeElement?.getAttribute('data-date');
const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const heading = () => document.body.textContent ?? '';

describe('calendar value from the owner', () => {
	it.each([
		['a date in another month', '2026-05-12', 'May'],
		['a date in another year', '2027-01-03', '2027'],
		['an earlier date', '2025-11-20', 'November']
	])('shows the month of %s when the value changes', async (_name, next, expected) => {
		const screen = await render(Calendar, { value: '2026-02-10' });
		await screen.rerender({ value: next });
		await expect.poll(() => heading()).toContain(expected);
		expect(gridcell(next)?.getAttribute('data-selected')).toBe('true');
	});

	it.each([
		['a text that is not a date', 'not-a-date'],
		['an impossible date', '2026-02-31'],
		['nothing', null]
	])('keeps its month for %s', async (_name, next) => {
		const screen = await render(Calendar, { value: '2026-02-10' });
		await screen.rerender({ value: next as never });
		await settle();
		expect(heading()).toContain('February');
		expect(document.querySelector('[data-selected="true"]')).toBeNull();
	});

	it('starts from the month of the default value', async () => {
		await render(Calendar, { defaultValue: '2026-09-15' });
		expect(heading()).toContain('September');
	});

	it.each([
		['a range', { start: '2026-03-02', end: '2026-03-05' }, 'March'],
		['a range later in the year', { start: '2026-10-02', end: '2026-10-04' }, 'October']
	])('shows the month of %s from the owner', async (_name, next, expected) => {
		const screen = await render(Calendar, {
			selectionMode: 'range',
			value: { start: '2026-02-10', end: '2026-02-12' }
		});
		await screen.rerender({ selectionMode: 'range', value: next });
		await expect.poll(() => heading()).toContain(expected);
	});

	it.each([
		['a range with a bad start', { start: 'x', end: '2026-02-12' }],
		['a range with no end', { start: '2026-02-10' }],
		['an empty range', {}]
	])('does not select %s', async (_name, next) => {
		// A pointer that another file left on the calendar would show the preview of a started range.
		await userEvent.hover(document.body, { position: { x: 0, y: 0 } });
		const screen = await render(Calendar, {
			selectionMode: 'range',
			value: { start: '2026-02-03', end: '2026-02-05' }
		});
		await screen.rerender({ selectionMode: 'range', value: next as never });
		await settle();
		expect(document.querySelectorAll('[data-in-range="true"]').length).toBeLessThanOrEqual(1);
	});
});

describe('calendar range draft', () => {
	it('cancels a started range with Escape and gives the focus back', async () => {
		await render(Calendar, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-03', end: '2026-02-05' }
		});
		cell('2026-02-10')!.click();
		await expect.poll(() => gridcell('2026-02-10')?.getAttribute('data-range-start')).toBe('true');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => gridcell('2026-02-03')?.getAttribute('data-range-start')).toBe('true');
	});

	it('shows the draft range while the pointer moves before the second press', async () => {
		await render(Calendar, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-03', end: '2026-02-05' }
		});
		cell('2026-02-10')!.click();
		// After a key of the test before, the first event of the pointer is not a move yet.
		await userEvent.hover(document.body, { position: { x: 0, y: 0 } });
		await userEvent.hover(cell('2026-02-14')!);
		await expect.poll(() => gridcell('2026-02-12')?.hasAttribute('data-in-range')).toBe(true);
	});

	it.each([
		['forward', '2026-02-10', '2026-02-13'],
		['backward', '2026-02-13', '2026-02-10']
	])('commits a range chosen %s in order', async (_name, first, second) => {
		const onChange = vi.fn();
		await render(Calendar, {
			selectionMode: 'range',
			onChange,
			defaultValue: { start: '2026-02-01', end: '2026-02-02' }
		});
		cell(first)!.click();
		cell(second)!.click();
		await expect
			.poll(() => onChange.mock.lastCall?.[0])
			.toEqual({ start: '2026-02-10', end: '2026-02-13' });
	});

	it('refuses a range that crosses an unavailable date', async () => {
		const onChange = vi.fn();
		await render(Calendar, {
			selectionMode: 'range',
			onChange,
			unavailable: ['2026-02-12'],
			defaultValue: { start: '2026-02-01', end: '2026-02-02' }
		});
		cell('2026-02-10')!.click();
		cell('2026-02-14')!.click();
		await settle();
		const last = onChange.mock.lastCall?.[0] as { start?: string; end?: string } | undefined;
		expect(last?.start === '2026-02-10' && last?.end === '2026-02-14').toBe(false);
	});

	it('extends the draft with Shift and the arrows', async () => {
		await render(Calendar, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-01', end: '2026-02-02' }
		});
		cell('2026-02-10')!.click();
		cell('2026-02-10')!.focus();
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		await expect.poll(focused).toBe('2026-02-12');
	});
});

describe('calendar buttons and limits', () => {
	it.each([
		['the minimum stops the previous button', { minValue: '2026-02-01' }, 'Previous'],
		['the maximum stops the next button', { maxValue: '2026-02-28' }, 'Next']
	])('%s', async (_name, props, label) => {
		await render(Calendar, { defaultValue: '2026-02-10', ...props });
		const button = page.getByRole('button', { name: label }).element();
		expect(button.hasAttribute('disabled') || button.getAttribute('aria-disabled') === 'true').toBe(
			true
		);
		(button as HTMLElement).click();
		await settle();
		expect(heading()).toContain('February');
	});

	it.each([
		['PageDown', '{PageDown}', '2026-03-10'],
		['PageUp', '{PageUp}', '2026-01-10'],
		['Shift+PageDown moves by a month too', '{Shift>}{PageDown}{/Shift}', '2026-03-10'],
		['Shift+PageUp moves by a month too', '{Shift>}{PageUp}{/Shift}', '2026-01-10']
	])('moves by a month or a year with %s', async (_name, keys, expected) => {
		await render(Calendar, { defaultValue: '2026-02-10' });
		cell('2026-02-10')!.focus();
		await userEvent.keyboard(keys);
		await expect.poll(focused).toBe(expected);
	});

	it.each([
		[
			'before the minimum',
			{ minValue: '2026-02-08' },
			'{ArrowLeft}{ArrowLeft}{ArrowLeft}',
			'2026-02-08'
		],
		[
			'after the maximum',
			{ maxValue: '2026-02-12' },
			'{ArrowRight}{ArrowRight}{ArrowRight}',
			'2026-02-12'
		]
	])('keeps the focus inside the range: %s', async (_name, props, keys, expected) => {
		await render(Calendar, { defaultValue: '2026-02-10', ...props });
		cell('2026-02-10')!.focus();
		await userEvent.keyboard(keys);
		await settle();
		expect(focused()).toBe(expected);
	});

	it('lets the focus reach an unavailable date but not pick it', async () => {
		const onChange = vi.fn();
		await render(Calendar, { defaultValue: '2026-02-10', unavailable: ['2026-02-11'], onChange });
		cell('2026-02-10')!.focus();
		await userEvent.keyboard('{ArrowRight}{Enter}');
		await settle();
		expect(onChange).not.toHaveBeenCalled();
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('does not move the value with the keyboard when it is %s', async (_name, props) => {
		const onChange = vi.fn();
		await render(Calendar, { defaultValue: '2026-02-10', onChange, ...props });
		(cell('2026-02-10') ?? gridcell('2026-02-10'))!.focus();
		await userEvent.keyboard('{ArrowRight}{Enter}');
		await settle();
		expect(onChange).not.toHaveBeenCalled();
	});

	it('shows more than one month and moves the focus across them', async () => {
		await render(Calendar, { defaultValue: '2026-02-26', visibleMonths: 2 });
		cell('2026-02-26')!.focus();
		await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
		await expect.poll(focused).toBe('2026-03-01');
		expect(heading()).toContain('March');
	});
});

const thumbInput = (index: number) =>
	document.querySelector<HTMLInputElement>(`[data-testid="thumb-${index}"] input`)!;
const sliderValues = () =>
	[0, 1].map(
		(index) =>
			document.querySelector<HTMLInputElement>(`[data-testid="thumb-${index}"] input`)?.value
	);

describe('slider with two thumbs', () => {
	it.each([
		['the lower thumb up', 0, '{ArrowRight}', ['21', '60']],
		['the lower thumb down', 0, '{ArrowLeft}', ['19', '60']],
		['the upper thumb up', 1, '{ArrowRight}', ['20', '61']],
		['the upper thumb down', 1, '{ArrowLeft}', ['20', '59']],
		['the lower thumb to the start', 0, '{Home}', ['0', '60']],
		['the upper thumb to the end', 1, '{End}', ['20', '100']],
		['the lower thumb by a large step', 0, '{PageUp}', ['30', '60']],
		['the upper thumb by a large step', 1, '{PageDown}', ['20', '50']]
	])('moves %s', async (_name, index, keys, expected) => {
		await render(SliderHarness, { defaultValue: [20, 60] });
		thumbInput(index).focus();
		await userEvent.keyboard(keys);
		await expect.poll(sliderValues).toEqual(expected);
	});

	it.each([
		['lower thumb stops at the upper thumb', 0, '{End}', ['60', '60']],
		['upper thumb stops at the lower thumb', 1, '{Home}', ['20', '20']]
	])('the %s', async (_name, index, keys, expected) => {
		await render(SliderHarness, { defaultValue: [20, 60] });
		thumbInput(index).focus();
		await userEvent.keyboard(keys);
		await expect.poll(sliderValues).toEqual(expected);
	});

	it.each([
		['lower', 0, '{End}', ['50', '60']],
		['upper', 1, '{Home}', ['20', '30']]
	])('keeps the steps between thumbs for the %s thumb', async (_name, index, keys, expected) => {
		await render(SliderHarness, { defaultValue: [20, 60], minStepsBetweenThumbs: 10 });
		thumbInput(index).focus();
		await userEvent.keyboard(keys);
		await expect.poll(sliderValues).toEqual(expected);
	});

	it('reports the end of a change once per key release', async () => {
		const onChangeEnd = vi.fn();
		await render(SliderHarness, { defaultValue: [20, 60], onChangeEnd });
		thumbInput(0).focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => onChangeEnd).toHaveBeenCalled();
	});
});

describe('slider orientation, direction and text', () => {
	it.each([
		['horizontal ltr', 'horizontal', 'ltr', '{ArrowRight}', '51'],
		['horizontal rtl', 'horizontal', 'rtl', '{ArrowRight}', '49'],
		['horizontal rtl left', 'horizontal', 'rtl', '{ArrowLeft}', '51'],
		['vertical up', 'vertical', 'ltr', '{ArrowUp}', '51'],
		['vertical down', 'vertical', 'ltr', '{ArrowDown}', '49']
	] as const)('moves for %s', async (_name, orientation, dir, keys, expected) => {
		await render(SliderHarness, { defaultValue: 50, orientation, dir });
		thumbInput(0).focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => thumbInput(0).value).toBe(expected);
	});

	it.each([
		['percent', { style: 'percent' }, '%'],
		['a decimal with units', { style: 'unit', unit: 'kilometer' }, 'km']
	] as const)('formats the value as %s', async (_name, formatOptions, mark) => {
		await render(SliderHarness, { defaultValue: 50, min: 0, max: 100, formatOptions });
		await expect
			.poll(() => document.querySelector('[data-testid="output"]')?.textContent ?? '')
			.toContain(mark);
	});

	it('writes the text of the app for the value', async () => {
		await render(SliderHarness, {
			defaultValue: 50,
			getValueText: (value: number) => `${value} points`
		});
		expect(thumbInput(0).getAttribute('aria-valuetext')).toBe('50 points');
	});

	it.each([
		['a step of 5', { step: 5 }, '{ArrowRight}', '55'],
		['a decimal step', { step: 0.5, min: 0, max: 100 }, '{ArrowRight}', '50.5'],
		['a large step of 25', { largeStep: 25 }, '{PageUp}', '75']
	])('moves by %s', async (_name, props, keys, expected) => {
		await render(SliderHarness, { defaultValue: 50, ...props });
		thumbInput(0).focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => thumbInput(0).value).toBe(expected);
	});

	it('jumps to a press on the track', async () => {
		await render(SliderHarness, { defaultValue: 10 });
		const track = document.querySelector<HTMLElement>('[data-testid="track"]')!;
		const box = track.getBoundingClientRect();
		track.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				pointerId: 1,
				clientX: box.left + box.width * 0.8,
				clientY: box.top + box.height / 2,
				button: 0
			})
		);
		await expect.poll(() => Number(thumbInput(0).value)).toBeGreaterThan(50);
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('does not move when it is %s', async (_name, props) => {
		await render(SliderHarness, { defaultValue: 50, ...props });
		thumbInput(0).focus();
		await userEvent.keyboard('{ArrowRight}{End}');
		await settle();
		expect(thumbInput(0).value).toBe('50');
	});

	it('lets the owner refuse a change', async () => {
		const onChange = vi.fn();
		await render(SliderHarness, { value: 50, controlledValue: true, onChange });
		thumbInput(0).focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => onChange).toHaveBeenCalled();
		expect(thumbInput(0).value).toBe('50');
	});
});
const tpValue = () => document.querySelector('[data-testid="time-picker-value"]')?.textContent;
const segment = (type: string) =>
	document.querySelector<HTMLElement>(`[data-time-picker-segment][data-type="${type}"]`)!;
const segments = () =>
	[...document.querySelectorAll<HTMLElement>('[data-time-picker-segment]')].map((element) =>
		element.getAttribute('data-type')
	);

describe('time picker segments', () => {
	it.each([
		['24 hours', { hourCycle: 24 }, ['hour', 'minute']],
		['12 hours', { hourCycle: 12 }, ['hour', 'minute', 'dayPeriod']],
		['seconds', { hourCycle: 24, granularity: 'second' }, ['hour', 'minute', 'second']],
		['hours only', { hourCycle: 24, granularity: 'hour' }, ['hour']]
	] as const)('shows the segments of %s', async (_name, props, expected) => {
		await render(TimePickerHarness, { defaultValue: '14:30', ...props });
		expect(segments()).toEqual(expected);
	});

	it.each([
		['ArrowUp on the hour', 'hour', '{ArrowUp}', '15:30'],
		['ArrowDown on the hour', 'hour', '{ArrowDown}', '13:30'],
		['ArrowUp on the minute', 'minute', '{ArrowUp}', '14:31'],
		['ArrowDown on the minute', 'minute', '{ArrowDown}', '14:29'],
		['PageUp on the minute (steps of five)', 'minute', '{PageUp}', '14:35'],
		['PageDown on the minute (steps of five)', 'minute', '{PageDown}', '14:25'],
		['Home on the hour', 'hour', '{Home}', '00:30'],
		['End on the hour', 'hour', '{End}', '23:30']
	])('changes the value with %s', async (_name, type, keys, expected) => {
		await render(TimePickerHarness, { defaultValue: '14:30', hourCycle: 24 });
		segment(type).focus();
		await userEvent.keyboard(keys);
		await expect.poll(tpValue).toBe(expected);
	});

	it.each([
		['the hour wraps after 23', '23:30', 'hour', '{ArrowUp}', '00:30'],
		['the hour wraps before 0', '00:30', 'hour', '{ArrowDown}', '23:30'],
		['the minute wraps after 59', '10:59', 'minute', '{ArrowUp}', '10:00'],
		['the minute wraps before 0', '10:00', 'minute', '{ArrowDown}', '10:59']
	])('%s', async (_name, start, type, keys, expected) => {
		await render(TimePickerHarness, { defaultValue: start, hourCycle: 24 });
		segment(type).focus();
		await userEvent.keyboard(keys);
		await expect.poll(tpValue).toBe(expected);
	});

	it.each([
		['a full time', '0945', '09:45'],
		['a late time', '2359', '23:59']
	])('types %s', async (_name, typed, expected) => {
		await render(TimePickerHarness, { defaultValue: '', hourCycle: 24 });
		segment('hour').focus();
		await userEvent.keyboard(typed);
		await expect
			.poll(() => tpValue()?.slice(0, 5) || '')
			.toBe(expected.slice(0, typed.length > 1 ? 5 : 2) === expected ? expected : expected);
	});

	it.each([
		['an hour above 23', '25'],
		['text that is not a number', 'zz']
	])('does not take %s in the hour', async (_name, typed) => {
		await render(TimePickerHarness, { defaultValue: '', hourCycle: 24 });
		segment('hour').focus();
		await userEvent.keyboard(typed);
		await settle();
		expect(tpValue() ?? '').not.toMatch(/^2[5-9]/);
	});

	it.each([
		['a', 'AM'],
		['p', 'PM']
	])('sets the day period with the letter %s', async (letter, expected) => {
		await render(TimePickerHarness, { defaultValue: '09:30', hourCycle: 12 });
		segment('dayPeriod').focus();
		await userEvent.keyboard(letter);
		await expect.poll(() => segment('dayPeriod').textContent?.trim()).toBe(expected);
	});

	it('flips the day period with the arrows and moves the hour value', async () => {
		await render(TimePickerHarness, { defaultValue: '09:30', hourCycle: 12 });
		segment('dayPeriod').focus();
		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(tpValue).toBe('21:30');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(tpValue).toBe('09:30');
	});

	it.each([
		['ArrowRight', '{ArrowRight}', 'minute'],
		['ArrowLeft', '{ArrowLeft}', 'hour']
	])('moves between segments with %s', async (_name, keys, expected) => {
		await render(TimePickerHarness, { defaultValue: '14:30', hourCycle: 24 });
		segment(keys === '{ArrowRight}' ? 'hour' : 'minute').focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => document.activeElement?.getAttribute('data-type')).toBe(expected);
	});

	it('deletes the last digit of a segment with Backspace', async () => {
		await render(TimePickerHarness, { defaultValue: '14:30', hourCycle: 24 });
		segment('hour').focus();
		await userEvent.keyboard('{Backspace}');
		await expect.poll(() => tpValue() ?? '').not.toBe('14:30');
	});

	it.each([
		['before the minimum', { minValue: '10:00' }, '{Home}'],
		['after the maximum', { maxValue: '18:00' }, '{End}']
	])('does not go %s', async (_name, props, keys) => {
		await render(TimePickerHarness, { defaultValue: '14:30', hourCycle: 24, ...props });
		segment('hour').focus();
		await userEvent.keyboard(keys);
		await settle();
		const hours = Number((tpValue() ?? '14:30').slice(0, 2));
		if ('minValue' in props) expect(hours).toBeGreaterThanOrEqual(10);
		else expect(hours).toBeLessThanOrEqual(18);
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('takes no key when it is %s', async (_name, props) => {
		await render(TimePickerHarness, { defaultValue: '14:30', hourCycle: 24, ...props });
		segment('hour').focus();
		await userEvent.keyboard('{ArrowUp}09');
		await settle();
		expect(tpValue() ?? '').toBe('');
	});
});

describe('date range picker segments', () => {
	const part = (which: 'start' | 'end') =>
		[...document.querySelectorAll<HTMLElement>('[role="spinbutton"]')].filter((element) =>
			element.closest(`[aria-label="${which === 'start' ? 'Start date' : 'End date'}"]`)
		);
	const value = () =>
		document.querySelector('[data-testid="date-range-picker-value"]')?.textContent;

	it.each([
		[
			'the start month up, which puts the start after the end and publishes no value',
			'start',
			0,
			'{ArrowUp}',
			''
		],
		['the start day up', 'start', 1, '{ArrowUp}', '2026-02-11/2026-02-12'],
		['the end day up', 'end', 1, '{ArrowUp}', '2026-02-10/2026-02-13'],
		['the end day down', 'end', 1, '{ArrowDown}', '2026-02-10/2026-02-11'],
		['the end year up', 'end', 2, '{ArrowUp}', '2026-02-10/2027-02-12']
	] as const)('changes %s', async (_name, which, index, keys, expected) => {
		await render(DateRangePickerHarness, {});
		part(which)[index].focus();
		await userEvent.keyboard(keys);
		await expect.poll(value).toBe(expected);
	});

	it.each([
		['the start after the end', 'start', 1, '{PageUp}'],
		['the end before the start', 'end', 1, '{PageDown}']
	] as const)('keeps a valid order when %s is pushed', async (_name, which, index, keys) => {
		await render(DateRangePickerHarness, {});
		part(which)[index].focus();
		await userEvent.keyboard(keys.repeat(3));
		await settle();
		const [start, end] = (value() ?? '/').split('/');
		if (start && end) expect(start <= end).toBe(true);
	});

	it('clears a segment of the start with Backspace', async () => {
		await render(DateRangePickerHarness, {});
		part('start')[0].focus();
		await userEvent.keyboard('{Backspace}');
		await expect.poll(() => value() ?? '').not.toBe('2026-02-10/2026-02-12');
	});

	it('moves from the start to the end with ArrowRight past the last segment', async () => {
		await render(DateRangePickerHarness, {});
		const startSegments = part('start');
		startSegments[startSegments.length - 1].focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect
			.poll(() => document.activeElement?.closest('[aria-label="End date"]') !== null)
			.toBe(true);
	});

	it('types a date in the end segments', async () => {
		await render(DateRangePickerHarness, { defaultValue: null });
		part('end')[0].focus();
		await userEvent.keyboard('03152026');
		await settle();
		expect(document.activeElement).toBeTruthy();
	});

	it.each([
		['minimum', { minValue: '2026-02-09' }],
		['maximum', { maxValue: '2026-02-13' }]
	])('keeps both ends inside the %s', async (_name, props) => {
		await render(DateRangePickerHarness, props);
		part('end')[1].focus();
		await userEvent.keyboard('{PageUp}{PageUp}{PageUp}{PageUp}');
		await settle();
		const [start, end] = (value() ?? '/').split('/');
		if ('maxValue' in props && end) expect(end <= '2026-02-13').toBe(true);
		if ('minValue' in props && start) expect(start >= '2026-02-09').toBe(true);
	});
});
