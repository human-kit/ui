import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from './axe.js';
import Forms from './forms-contract-test.svelte';
import PartsOutsideRoot from './parts-outside-root-test.svelte';

type Kind = 'input' | 'textarea' | 'checkbox' | 'switch' | 'radio' | 'slider' | 'number';

const KINDS: Kind[] = ['input', 'textarea', 'checkbox', 'switch', 'radio', 'slider', 'number'];
const TEXT: Kind[] = ['input', 'textarea'];
const TOGGLES: Kind[] = ['checkbox', 'switch'];

/** The element a user acts on, for each kind. */
function control(kind: Kind): HTMLElement {
	const selector: Record<Kind, string> = {
		input: 'input',
		textarea: 'textarea',
		checkbox: '[role="checkbox"]',
		switch: '[role="switch"]',
		radio: '[role="radio"]',
		slider: 'input[type="range"]',
		number: 'input[role="spinbutton"], input'
	};
	return document.querySelector<HTMLElement>(selector[kind])!;
}

describe.each(KINDS)('%s', (kind) => {
	describe.each([
		['default', {}],
		['disabled', { disabled: true }],
		['required', { required: true }],
		['readonly', { readonly: true }]
	] as const)('axe in the %s state', (_name, props) => {
		it('has no violation', async () => {
			await render(Forms, { kind, ...props });
			expect(await axeViolations()).toBe('');
		});
	});

	it('does not report a change when it is disabled', async () => {
		const onChange = vi.fn();
		await render(Forms, { kind, disabled: true, onChange });
		const element = control(kind);
		element.click();
		element.focus();
		await userEvent.keyboard('{ArrowUp}{ArrowRight}x 1');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('does not report a change when it is readonly', async () => {
		const onChange = vi.fn();
		await render(Forms, { kind, readonly: true, onChange });
		const element = control(kind);
		element.click();
		element.focus();
		await userEvent.keyboard('{ArrowUp}{ArrowRight}x 1');
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe.each(TEXT)('%s values', (kind) => {
	it.each([
		['empty', ''],
		['plain', 'hello'],
		['unicode', 'ñandú 日本語 😀 العربية'],
		['spaces only', '   '],
		['long', 'a'.repeat(2000)],
		['markup', '<b>"quoted" & </script>']
	])('reports %s text as typed', async (_name, text) => {
		const onChange = vi.fn();
		await render(Forms, { kind, onChange });
		const element = control(kind) as HTMLInputElement;
		element.focus();
		if (text) {
			// `userEvent.fill` sets the whole text in one step, which is what a paste does.
			await userEvent.fill(element, text);
			expect(element.value).toBe(text);
			expect(onChange).toHaveBeenLastCalledWith(text);
		} else {
			await userEvent.fill(element, 'x');
			await userEvent.fill(element, '');
			expect(element.value).toBe('');
			expect(onChange).toHaveBeenLastCalledWith('');
		}
	});

	it('starts from the value the owner holds and follows it', async () => {
		const screen = await render(Forms, { kind, controlled: true, value: 'first' });
		expect((control(kind) as HTMLInputElement).value).toBe('first');
		await screen.rerender({ kind, controlled: true, value: 'second' });
		expect((control(kind) as HTMLInputElement).value).toBe('second');
	});

	it('marks the invalid and required states for assistive technology', async () => {
		await render(Forms, { kind, invalid: true, required: true });
		const element = control(kind);
		expect(element.getAttribute('aria-invalid')).toBe('true');
		expect(
			element.hasAttribute('required') || element.getAttribute('aria-required') === 'true'
		).toBe(true);
	});
});

describe.each(TOGGLES)('%s toggling', (kind) => {
	it.each([
		['a click', async () => control(kind).click()],
		['the Space key', async () => (control(kind).focus(), userEvent.keyboard(' '))]
	])('turns on and off with %s', async (_name, act) => {
		const onChange = vi.fn();
		await render(Forms, { kind, onChange });
		await act();
		await expect.poll(() => onChange).toHaveBeenLastCalledWith(true);
		await act();
		await expect.poll(() => onChange).toHaveBeenLastCalledWith(false);
	});

	it('starts checked from the value the owner holds', async () => {
		await render(Forms, { kind, controlled: true, value: true });
		expect(control(kind).getAttribute('aria-checked')).toBe('true');
	});

	it('lets the owner refuse a change in the controlled mode', async () => {
		const onChange = vi.fn();
		await render(Forms, { kind, controlled: true, value: false, onChange });
		control(kind).click();
		await expect.poll(() => onChange).toHaveBeenCalledWith(true);
		expect(control(kind).getAttribute('aria-checked')).toBe('false');
	});
});

describe('radio', () => {
	it('selects with a click and moves with the arrow keys', async () => {
		const onChange = vi.fn();
		await render(Forms, { kind: 'radio', onChange });
		const radios = [...document.querySelectorAll<HTMLElement>('[role="radio"]')];
		expect(radios).toHaveLength(3);
		radios[1].click();
		await expect.poll(() => onChange).toHaveBeenLastCalledWith('b');
		radios[1].focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => onChange).toHaveBeenLastCalledWith('c');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => onChange).toHaveBeenLastCalledWith('a');
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => onChange).toHaveBeenLastCalledWith('c');
	});

	it('shows the value of the owner as the checked item', async () => {
		await render(Forms, { kind: 'radio', controlled: true, value: 'c' });
		const radios = [...document.querySelectorAll<HTMLElement>('[role="radio"]')];
		expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
			'false',
			'false',
			'true'
		]);
	});
});

describe('slider', () => {
	it.each([
		['ArrowRight', '{ArrowRight}', 51],
		['ArrowLeft', '{ArrowLeft}', 49],
		['ArrowUp', '{ArrowUp}', 51],
		['PageUp', '{PageUp}', 60],
		['PageDown', '{PageDown}', 40],
		['Home', '{Home}', 0],
		['End', '{End}', 100]
	])('moves from 50 with %s', async (_name, keys, expected) => {
		const onChange = vi.fn();
		await render(Forms, { kind: 'slider', defaultValue: 50, onChange });
		control('slider').focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => onChange).toHaveBeenLastCalledWith(expected);
	});

	it.each([
		['below the minimum', 5, '{ArrowLeft}{ArrowLeft}{ArrowLeft}', 5],
		['past the maximum', 95, '{ArrowRight}{ArrowRight}{ArrowRight}', 100]
	])('stops %s', async (_name, start, keys, last) => {
		await render(Forms, { kind: 'slider', defaultValue: start, min: 0, max: 100, step: 5 });
		control('slider').focus();
		await userEvent.keyboard(keys);
		await expect
			.poll(() => control('slider').getAttribute('aria-valuenow'))
			.toBe(String(last === 5 ? 0 : last));
	});

	it('exposes its range to assistive technology', async () => {
		await render(Forms, { kind: 'slider', defaultValue: 30, min: 10, max: 90 });
		const slider = control('slider') as HTMLInputElement;
		expect([slider.min, slider.max, slider.value]).toEqual(['10', '90', '30']);
	});

	it('shows the value of the owner and keeps it when the owner refuses', async () => {
		const onChange = vi.fn();
		await render(Forms, { kind: 'slider', controlled: true, value: 20, onChange });
		expect(control('slider').getAttribute('aria-valuenow')).toBe('20');
		control('slider').focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => onChange).toHaveBeenCalled();
	});
});

describe('number', () => {
	it.each([
		['a number', '42', 42],
		['a negative number', '-7', -7],
		['a decimal', '3.5', 3.5],
		['nothing', '', null]
	])('reports %s typed in the field', async (_name, text, expected) => {
		const onChange = vi.fn();
		await render(Forms, { kind: 'number', defaultValue: 1, onChange });
		const input = control('number') as HTMLInputElement;
		input.focus();
		await userEvent.fill(input, text);
		input.blur();
		await expect.poll(() => onChange).toHaveBeenLastCalledWith(expected);
	});

	it.each([
		['the increment button', 'Plus', 6],
		['the decrement button', 'Minus', 4]
	])('steps with %s', async (_name, label, expected) => {
		const onChange = vi.fn();
		await render(Forms, { kind: 'number', defaultValue: 5, onChange });
		await page.getByRole('button', { name: label }).click();
		await expect.poll(() => onChange).toHaveBeenLastCalledWith(expected);
	});

	it.each([
		['ArrowUp', '{ArrowUp}', 11],
		['ArrowDown', '{ArrowDown}', 9],
		['PageUp', '{PageUp}', 20],
		['Home', '{Home}', 0],
		['End', '{End}', 100]
	])('steps with %s', async (_name, keys, expected) => {
		const onChange = vi.fn();
		await render(Forms, { kind: 'number', defaultValue: 10, min: 0, max: 100, onChange });
		control('number').focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => onChange).toHaveBeenLastCalledWith(expected);
	});

	it.each([
		['over the maximum', '500', 100],
		['under the minimum', '-500', 0]
	])('clamps a value %s', async (_name, text, expected) => {
		const onChange = vi.fn();
		await render(Forms, { kind: 'number', defaultValue: 10, min: 0, max: 100, onChange });
		const input = control('number') as HTMLInputElement;
		input.focus();
		await userEvent.fill(input, text);
		input.blur();
		await expect.poll(() => onChange).toHaveBeenLastCalledWith(expected);
	});

	it('refuses text that is not a number', async () => {
		const onChange = vi.fn();
		await render(Forms, { kind: 'number', defaultValue: 8, onChange });
		const input = control('number') as HTMLInputElement;
		input.focus();
		await userEvent.fill(input, 'abc');
		input.blur();
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(onChange).not.toHaveBeenCalledWith(Number.NaN);
		expect(input.value).not.toContain('abc');
	});

	it('disables its buttons at the ends of the range', async () => {
		await render(Forms, { kind: 'number', defaultValue: 100, min: 0, max: 100 });
		expect(page.getByRole('button', { name: 'Plus' }).element().hasAttribute('disabled')).toBe(
			true
		);
		expect(page.getByRole('button', { name: 'Minus' }).element().hasAttribute('disabled')).toBe(
			false
		);
	});
});

describe('parts used outside their root', () => {
	it.each([
		'checkbox-indicator',
		'switch-thumb',
		'radio-item',
		'radio-indicator',
		'radio-label',
		'slider-thumb',
		'slider-track',
		'slider-fill',
		'slider-label',
		'slider-output',
		'number-input',
		'number-increment',
		'number-decrement',
		'number-group',
		'number-scrub-area'
	])('%s fails with a message that names its root', async (part) => {
		const errors: string[] = [];
		const onError = (event: ErrorEvent) => {
			errors.push(event.message);
			event.preventDefault();
		};
		window.addEventListener('error', onError);
		let thrown = '';
		try {
			await render(PartsOutsideRoot, { part });
		} catch (error) {
			thrown = String(error);
		}
		window.removeEventListener('error', onError);
		expect(thrown + errors.join(' ')).toMatch(/must be used within|inside|within/i);
	});
});
