import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ColorPickerHarness from '../color-picker/root/color-picker-test.svelte';
import CollapsibleHarness from '../collapsible/root/collapsible-test.svelte';
import PinInputHarness from '../pin-input/root/pin-input-test.svelte';
import ProgressHarness from '../progress/root/progress-test.svelte';
import { pasteText } from './paste.js';

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const input = (id: string) => byId(id).querySelector<HTMLInputElement>('input[type="range"]')!;
const bound = () => JSON.parse(byId('bound-value').textContent ?? 'null') as string;
const settle = () => new Promise((resolve) => setTimeout(resolve, 80));

describe('color picker hue slider keyboard', () => {
	it.each([
		['ArrowRight', '{ArrowRight}', 181],
		['ArrowLeft', '{ArrowLeft}', 179],
		['ArrowUp', '{ArrowUp}', 181],
		['ArrowDown', '{ArrowDown}', 179],
		['PageUp', '{PageUp}', 195],
		['PageDown', '{PageDown}', 165],
		['Home', '{Home}', 0],
		['End', '{End}', 360]
	])('moves from 180 degrees with %s', async (_name, keys, expected) => {
		await render(ColorPickerHarness, { defaultValue: '#00ffff' });
		input('hue-slider').focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => Number(input('hue-slider').value)).toBe(expected);
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('does not move when it is %s', async (_name, props) => {
		await render(ColorPickerHarness, { defaultValue: '#00ffff', ...props });
		input('hue-slider').focus();
		await userEvent.keyboard('{ArrowRight}{End}');
		await settle();
		expect(Number(input('hue-slider').value)).toBe(180);
	});
});

describe('color picker alpha slider keyboard', () => {
	it.each([
		['ArrowLeft', '{ArrowLeft}', 'lower'],
		['PageDown', '{PageDown}', 'lower'],
		['Home', '{Home}', 'lower'],
		['End', '{End}', 'same']
	])('goes %s from a full alpha', async (_name, keys, expected) => {
		await render(ColorPickerHarness, { defaultValue: '#00ffff', alpha: true });
		const slider = input('alpha-slider');
		slider.focus();
		const before = Number(slider.value);
		await userEvent.keyboard(keys);
		await settle();
		const after = Number(input('alpha-slider').value);
		if (expected === 'lower') expect(after).toBeLessThan(before);
		else expect(after).toBe(before);
	});
});

describe('color picker area keyboard', () => {
	it.each([
		['x', 'ArrowRight', 'ArrowLeft'],
		['y', 'ArrowUp', 'ArrowDown']
	])('moves along the %s axis with the arrows', async (axis, up, down) => {
		await render(ColorPickerHarness, { defaultValue: '#aa5555' });
		const field = byId('area-thumb').querySelector<HTMLInputElement>(`input[data-axis="${axis}"]`)!;
		field.focus();
		const start = Number(field.value);
		await userEvent.keyboard(`{${up}}`);
		await expect.poll(() => Number(field.value)).toBeGreaterThan(start);
		await userEvent.keyboard(`{${down}}{${down}}`);
		await expect.poll(() => Number(field.value)).toBeLessThan(start);
	});

	it('does not move when it is disabled or readonly', async () => {
		for (const props of [{ disabled: true }, { readonly: true }]) {
			const screen = await render(ColorPickerHarness, { defaultValue: '#808080', ...props });
			const field = byId('area-thumb').querySelector<HTMLInputElement>('input[data-axis="x"]')!;
			const start = field.value;
			field.focus();
			await userEvent.keyboard('{ArrowRight}');
			await settle();
			expect(field.value).toBe(start);
			screen.unmount();
		}
	});
});

describe('color picker swatches, fields and formats', () => {
	it.each([
		['the second swatch', 'swatch-1', '#00ff00'],
		['the third swatch', 'swatch-2', '#0000ff']
	])('takes the color of %s on a click', async (_name, id, expected) => {
		await render(ColorPickerHarness, {});
		byId(id).click();
		await expect.poll(bound).toBe(expected);
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('ignores a swatch when it is %s', async (_name, props) => {
		await render(ColorPickerHarness, props);
		byId('swatch-1').click();
		await settle();
		expect(bound() ?? '#ff0000').not.toBe('#00ff00');
	});

	it.each([
		['a full hex', '#00ff00', '#00ff00'],
		['a hex with no hash', '0000ff', '#0000ff'],
		['a short hex', '#0f0', '#00ff00'],
		['an upper case hex', '#FF00FF', '#ff00ff']
	])('reads %s typed in the hex field', async (_name, text, expected) => {
		await render(ColorPickerHarness, {});
		const field = byId('hex') as HTMLInputElement;
		field.focus();
		await userEvent.fill(field, text);
		field.blur();
		await expect.poll(bound).toBe(expected);
	});

	it.each([
		['text that is not a color', 'zzz'],
		['too many digits', '#1234567'],
		['nothing', '']
	])('keeps the color when the hex field has %s', async (_name, text) => {
		await render(ColorPickerHarness, { defaultValue: '#123456' });
		const field = byId('hex') as HTMLInputElement;
		field.focus();
		await userEvent.fill(field, text);
		field.blur();
		await settle();
		expect(byId('hex') && (byId('hex') as HTMLInputElement).value.toLowerCase()).toContain(
			'123456'
		);
	});

	it.each([
		['red', 'red', '255'],
		['green', 'green', '0'],
		['blue', 'blue', '0']
	])('shows the %s channel of #ff0000', async (_name, id, expected) => {
		await render(ColorPickerHarness, {});
		expect((byId(id) as HTMLInputElement).value).toBe(expected);
	});

	it.each([
		['red', 'red', '128', '#800000'],
		['green', 'green', '255', '#00ff00'],
		['blue', 'blue', '255', '#ff00ff']
	])('sets the %s channel', async (_name, id, text, expected) => {
		await render(ColorPickerHarness, { defaultValue: id === 'blue' ? '#ff0000' : '#000000' });
		const field = byId(id) as HTMLInputElement;
		field.focus();
		await userEvent.fill(field, text);
		field.blur();
		await expect.poll(bound).toBe(expected);
	});

	it.each([['hsl'], ['rgb'], ['hsb'], ['hex']] as const)(
		'reports a value in the %s format',
		async (format) => {
			await render(ColorPickerHarness, { format, defaultValue: '#00ff00' });
			byId('swatch-0').click();
			await settle();
			expect(typeof bound()).toBe('string');
			expect(bound().length).toBeGreaterThan(3);
		}
	);
});

describe('collapsible', () => {
	it.each([
		['click', async () => byId('trigger').click()],
		['Enter', async () => (byId('trigger').focus(), userEvent.keyboard('{Enter}'))],
		['Space', async () => (byId('trigger').focus(), userEvent.keyboard(' '))]
	])('opens and closes with %s', async (_name, act) => {
		await render(CollapsibleHarness, {});
		expect(byId('trigger').getAttribute('aria-expanded')).toBe('false');
		await act();
		await expect.poll(() => byId('trigger').getAttribute('aria-expanded')).toBe('true');
		await act();
		await expect.poll(() => byId('trigger').getAttribute('aria-expanded')).toBe('false');
	});

	it('links the trigger to the panel', async () => {
		await render(CollapsibleHarness, { defaultOpen: true });
		expect(byId('trigger').getAttribute('aria-controls')).toBe(byId('panel').id);
	});

	it.each([
		['hides a closed panel from assistive technology', false, true],
		['shows an open panel', true, false]
	])('%s', async (_name, defaultOpen, hidden) => {
		await render(CollapsibleHarness, { defaultOpen, forceMount: true });
		const panel = byId('panel');
		const isHidden =
			panel.hasAttribute('hidden') ||
			panel.hasAttribute('inert') ||
			panel.getAttribute('aria-hidden') === 'true';
		expect(isHidden).toBe(hidden);
	});

	it('does not toggle when it is disabled', async () => {
		await render(CollapsibleHarness, { disabled: true });
		byId('trigger').click();
		await settle();
		expect(byId('trigger').getAttribute('aria-expanded')).toBe('false');
	});

	it('keeps the state of the owner when it refuses a change', async () => {
		await render(CollapsibleHarness, { controlled: true, applyChanges: false, open: false });
		byId('trigger').click();
		await settle();
		expect(byId('trigger').getAttribute('aria-expanded')).toBe('false');
	});
});
const boundText = () => JSON.parse(byId('bound-value').textContent ?? '""') as string | undefined;
const cells = () => [...document.querySelectorAll<HTMLInputElement>('[data-testid^="cell-"]')];

describe('pin input', () => {
	it.each([
		['digits', 'numeric', '1234', '1234'],
		['letters in a numeric field', 'numeric', 'ab12', '12'],
		['letters', 'alphabetic', 'ab12cd', 'abcd'],
		['letters and digits', 'alphanumeric', 'a1-b2', 'a1b2'],
		['more than the length, where the last cell takes the last digit', 'numeric', '123456', '1236']
	] as const)('types %s as %s', async (_name, type, typed, expected) => {
		await render(PinInputHarness, { type, length: 4 });
		cells()[0].focus();
		await userEvent.keyboard(typed);
		await expect.poll(() => (boundText() ?? '').slice(0, 4)).toBe(expected);
	});

	it('moves back and clears with Backspace', async () => {
		await render(PinInputHarness, { length: 4, type: 'numeric' });
		cells()[0].focus();
		await userEvent.keyboard('123');
		await userEvent.keyboard('{Backspace}{Backspace}');
		await expect.poll(() => boundText()).toBe('1');
	});

	it.each([
		['ArrowLeft', '{ArrowLeft}', 1],
		['ArrowRight', '{ArrowRight}', 3],
		['Home', '{Home}', 0],
		['End', '{End}', 3]
	])('moves the focus with %s', async (_name, keys, expected) => {
		await render(PinInputHarness, { length: 4, type: 'numeric', defaultValue: '1234' });
		cells()[2].focus();
		await userEvent.keyboard(keys);
		await expect
			.poll(() => cells().indexOf(document.activeElement as HTMLInputElement))
			.toBe(expected);
	});

	it('reports completion once, with the whole value', async () => {
		const onComplete = vi.fn();
		await render(PinInputHarness, { length: 4, type: 'numeric', onComplete });
		cells()[0].focus();
		await userEvent.keyboard('1234');
		await expect.poll(() => onComplete).toHaveBeenCalledWith('1234');
		expect(onComplete).toHaveBeenCalledTimes(1);
	});

	it('takes a pasted code', async () => {
		await render(PinInputHarness, { length: 4, type: 'numeric' });
		cells()[0].focus();
		pasteText(cells()[0], '9876');
		await expect.poll(() => boundText()).toBe('9876');
	});

	it('masks the cells when it is asked to', async () => {
		await render(PinInputHarness, { length: 4, mask: true, defaultValue: '1234' });
		expect(cells().every((cell) => cell.type === 'password')).toBe(true);
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('takes no input when it is %s', async (_name, props) => {
		await render(PinInputHarness, { length: 4, type: 'numeric', ...props });
		cells()[0].focus();
		await userEvent.keyboard('1234');
		await settle();
		expect(boundText() ?? '').toBe('');
	});

	it('names every cell', async () => {
		await render(PinInputHarness, { length: 6 });
		expect(cells()).toHaveLength(6);
		for (const cell of cells()) expect(cell.getAttribute('aria-label') ?? '').not.toBe('');
	});
});

describe('progress', () => {
	it.each([
		['a value', { value: 40 }, '40'],
		['zero', { value: 0 }, '0'],
		['the maximum', { value: 100 }, '100'],
		['a custom range', { value: 5, min: 0, max: 10 }, '5']
	])('has the role and the value of %s', async (_name, props, now) => {
		await render(ProgressHarness, props);
		const bar = byId('progress');
		expect(bar.getAttribute('role')).toBe('progressbar');
		expect(bar.getAttribute('aria-valuenow')).toBe(now);
	});

	it('is indeterminate with no value', async () => {
		await render(ProgressHarness, { value: null });
		expect(byId('progress').hasAttribute('aria-valuenow')).toBe(false);
	});

	it.each([
		['more than the maximum', 150, 100],
		['less than the minimum', -20, 0]
	])('clamps %s', async (_name, value, expected) => {
		await render(ProgressHarness, { value });
		await settle();
		expect(Number(byId('progress').getAttribute('aria-valuenow'))).toBe(expected);
	});

	it.each([
		['percent', { style: 'percent' }, '%'],
		['a currency', { style: 'currency', currency: 'USD' }, '$']
	] as const)('formats the value as %s', async (_name, format, mark) => {
		await render(ProgressHarness, {
			value: 40,
			max: 100,
			format: format as Intl.NumberFormatOptions
		});
		expect(byId('value').textContent).toContain(mark);
	});

	it('names the bar from its label', async () => {
		await render(ProgressHarness, { value: 10 });
		expect(byId('progress').getAttribute('aria-labelledby')).toBe(byId('label').id);
	});

	it.each([['horizontal'], ['vertical']] as const)(
		'exposes a %s orientation',
		async (orientation) => {
			await render(ProgressHarness, { value: 10, orientation });
			expect(byId('progress').getAttribute('data-orientation')).toBe(orientation);
		}
	);
});
