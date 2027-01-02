import { flushSync, mount, unmount } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import {
	expectFocusVisibleImpliesFocused,
	expectNoFalseFocusAttributes
} from '../test-utils/focus-contract.js';
import { mountInDisabledFieldset } from '../test-utils/disabled-fieldset.js';
import NumberFieldTest from './number-field-test.svelte';

function getValueOutput(): string | null {
	return document.querySelector('[data-number-field-value]')?.textContent ?? null;
}

function setInputText(input: HTMLInputElement, value: string) {
	input.value = value;
	input.dispatchEvent(new InputEvent('input', { bubbles: true, data: value }));
}

function pointerEvent(type: string, clientX: number, pointerType = ''): PointerEvent {
	return new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		button: 0,
		clientX,
		pointerType
	});
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

async function expectRepeatStopsOn(stopEvent: 'pointerup' | 'pointercancel' | 'pointerleave') {
	const screen = await render(NumberFieldTest, { defaultValue: 0 });
	const increment = screen.getByRole('button', { name: 'Increment' }).element();

	increment?.dispatchEvent(pointerEvent('pointerdown', 0));
	await wait(520);
	increment?.dispatchEvent(pointerEvent(stopEvent, 0));

	const valueAfterStop = getValueOutput();
	expect(Number(valueAfterStop)).toBeGreaterThan(1);

	await wait(180);
	expect(getValueOutput()).toBe(valueAfterStop);
}

describe('NumberField', () => {
	it.each([undefined, 'own-input'])(
		'points the steppers to the input with aria-controls (input id %s)',
		async (inputId) => {
			await render(NumberFieldTest, { inputId });
			const input = document.querySelector('input[aria-label="Amount"]')!;
			if (inputId) expect(input.id).toBe(inputId);
			const steppers = [...document.querySelectorAll('button[aria-controls]')];
			expect(steppers).toHaveLength(2);
			for (const stepper of steppers) {
				await expect.poll(() => stepper.getAttribute('aria-controls')).toBe(input.id);
				expect(document.getElementById(stepper.getAttribute('aria-controls')!)).toBe(input);
			}
		}
	);

	it('renders a spinbutton input and grouped steppers', async () => {
		const screen = await render(NumberFieldTest);
		const input = screen.getByRole('spinbutton', { name: 'Amount' });

		expect(input.element()?.tagName).toBe('INPUT');
		expect(input.element()?.getAttribute('type')).toBe('text');
		expect(input.element()?.getAttribute('inputmode')).toBe('decimal');
		expect(input.element()?.getAttribute('data-number-field-input')).toBe('true');
		expect(screen.getByRole('button', { name: 'Increment' }).element()).toBeInstanceOf(
			HTMLButtonElement
		);
		expect(screen.getByRole('button', { name: 'Decrement' }).element()).toBeInstanceOf(
			HTMLButtonElement
		);
	});

	it('supports defaultValue and bind:value', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 5 });
		const input = screen.getByRole('spinbutton', { name: 'Amount' });

		expect(input.element()).toHaveValue('5');
		await expect.poll(getValueOutput).toBe('5');
	});

	it('formats the initial value with LocaleProvider locale', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 123456.78,
			locale: 'hi-IN-u-nu-deva',
			formatOptions: { maximumFractionDigits: 2 }
		});
		const input = screen.getByRole('spinbutton', { name: 'Amount' });

		expect(input.element()).toHaveValue('१,२३,४५६.७८');
	});

	it('formats Arabic-Indic digits from LocaleProvider locale', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 9876.5,
			locale: 'ar-EG-u-nu-arab',
			formatOptions: { maximumFractionDigits: 1 }
		});
		const input = screen.getByRole('spinbutton', { name: 'Amount' });

		expect(input.element()).toHaveValue('٩٬٨٧٦٫٥');
	});

	it('updates bind:value from text input', async () => {
		const screen = await render(NumberFieldTest);
		const input = screen.getByRole('spinbutton', { name: 'Amount' });

		setInputText(input.element() as HTMLInputElement, '12.5');

		await expect.poll(getValueOutput).toBe('12.5');
		expect(input.element()?.getAttribute('aria-valuenow')).toBe('12.5');
		expect(input.element()?.getAttribute('data-input-state')).toBe('synced');
	});

	it('does not expose stale aria value attributes for partial or invalid drafts', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 5 });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '-');

		await expect.poll(getValueOutput).toBe('5');
		expect(inputElement.getAttribute('aria-valuenow')).toBeNull();
		expect(inputElement.getAttribute('aria-valuetext')).toBeNull();
		expect(inputElement.getAttribute('data-input-state')).toBe('partial');
		expect(inputElement.getAttribute('data-invalid')).toBeNull();

		setInputText(inputElement, '1.2.3');

		await expect.poll(getValueOutput).toBe('5');
		expect(inputElement.getAttribute('aria-valuenow')).toBeNull();
		expect(inputElement.getAttribute('aria-valuetext')).toBeNull();
		expect(inputElement.getAttribute('data-input-state')).toBe('invalid');
		expect(inputElement.getAttribute('data-invalid')).toBe('true');
	});

	it('clamps direct out-of-range typing on blur when allowOutOfRange is false', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 5, min: 0, max: 10 });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		setInputText(inputElement, '99');

		await expect.poll(getValueOutput).toBe('5');
		expect(inputElement).toHaveValue('99');
		expect(inputElement.getAttribute('aria-valuenow')).toBeNull();
		expect(inputElement.getAttribute('data-input-state')).toBe('out-of-range');
		expect(inputElement.getAttribute('data-invalid')).toBe('true');
		expect(inputElement.checkValidity()).toBe(false);

		inputElement.blur();

		await expect.poll(() => inputElement.value).toBe('10');
		await expect.poll(getValueOutput).toBe('10');
		expect(inputElement.getAttribute('data-input-state')).toBe('synced');
		expect(inputElement.getAttribute('data-invalid')).toBeNull();
		expect(inputElement.checkValidity()).toBe(true);
	});

	it('keeps typing after an out-of-range draft and clamps to max on blur', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: null, min: 0, max: 100 });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		await userEvent.type(inputElement, '3333');

		await expect.poll(getValueOutput).toBe('33');
		expect(inputElement).toHaveValue('3333');
		expect(inputElement.getAttribute('aria-valuenow')).toBeNull();
		expect(inputElement.getAttribute('data-input-state')).toBe('out-of-range');
		expect(inputElement.getAttribute('data-invalid')).toBe('true');

		inputElement.blur();

		await expect.poll(getValueOutput).toBe('100');
		expect(inputElement).toHaveValue('100');
		expect(inputElement.getAttribute('aria-valuenow')).toBe('100');
		expect(inputElement.getAttribute('data-input-state')).toBe('synced');
	});

	it('sets native custom validity for invalid drafts and out-of-range values', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 5,
			min: 0,
			max: 10,
			allowOutOfRange: true
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '1.2.3');
		await expect.poll(() => inputElement.validationMessage).toBe('Enter a valid number.');
		expect(inputElement.checkValidity()).toBe(false);

		setInputText(inputElement, '99');
		await expect.poll(getValueOutput).toBe('99');
		await expect.poll(() => inputElement.validationMessage).toBe('Value must be between 0 and 10.');
		expect(inputElement.checkValidity()).toBe(false);
	});

	it('allows direct out-of-range typing when allowOutOfRange is true', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 5,
			min: 0,
			max: 10,
			allowOutOfRange: true
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '99');

		await expect.poll(getValueOutput).toBe('99');
		expect(inputElement.getAttribute('aria-valuenow')).toBe('99');
		expect(inputElement.getAttribute('data-input-state')).toBe('synced');
		expect(inputElement.getAttribute('data-invalid')).toBe('true');

		inputElement.focus();
		await userEvent.keyboard('{ArrowDown}');

		await expect.poll(getValueOutput).toBe('10');
	});

	it('uses localized default stepper labels from LocaleProvider', async () => {
		const screen = await render(NumberFieldTest, { locale: 'es-AR' });

		expect(screen.getByRole('button', { name: 'Incrementar' }).element()).toBeInstanceOf(
			HTMLButtonElement
		);
		expect(screen.getByRole('button', { name: 'Disminuir' }).element()).toBeInstanceOf(
			HTMLButtonElement
		);
	});

	it('lets explicit stepper labels override localized defaults', async () => {
		const screen = await render(NumberFieldTest, {
			locale: 'es-AR',
			incrementAriaLabel: 'Add one',
			decrementAriaLabel: 'Remove one'
		});

		expect(screen.getByRole('button', { name: 'Add one' }).element()).toBeInstanceOf(
			HTMLButtonElement
		);
		expect(screen.getByRole('button', { name: 'Remove one' }).element()).toBeInstanceOf(
			HTMLButtonElement
		);
	});

	it('formats and parses currency values through LocaleProvider', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 1234.5,
			formatOptions: { style: 'currency', currency: 'USD' }
		});
		const input = screen.getByRole('spinbutton', { name: 'Amount' });

		expect(input.element()).toHaveValue('$1,234.50');

		setInputText(input.element() as HTMLInputElement, '$2,000.25');

		await expect.poll(getValueOutput).toBe('2000.25');
	});

	it('takes an edit in a price whose thousands have a different sign', async () => {
		const screen = await render(NumberFieldTest, {
			value: 1234,
			locale: 'de-AT',
			formatOptions: { style: 'currency', currency: 'EUR' }
		});
		const input = screen.getByRole('spinbutton', { name: 'Amount' }).element() as HTMLInputElement;
		expect(input.value).toContain('1.234,00');

		await userEvent.click(input);
		input.setSelectionRange(input.value.indexOf(','), input.value.indexOf(','));
		await userEvent.keyboard('5');
		await expect.poll(getValueOutput).toBe('12345');

		await userEvent.tab();
		await expect.poll(() => input.value).toContain('12.345,00');
	});

	it('takes an edit in a number whose unit has a different word for one', async () => {
		const screen = await render(NumberFieldTest, {
			value: 1,
			formatOptions: { style: 'unit', unit: 'minute', unitDisplay: 'long' }
		});
		const input = screen.getByRole('spinbutton', { name: 'Amount' }).element() as HTMLInputElement;
		expect(input.value).toBe('1 minute');

		await userEvent.click(input);
		input.setSelectionRange(1, 1);
		await userEvent.keyboard('5');
		await expect.poll(getValueOutput).toBe('15');
		await userEvent.tab();
		await expect.poll(() => input.value).toBe('15 minutes');
	});

	it('rounds parsed currency values to the displayed fraction digits', async () => {
		const screen = await render(NumberFieldTest, {
			formatOptions: { style: 'currency', currency: 'EUR' },
			locale: 'fr-FR'
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '0,003');
		await expect.poll(getValueOutput).toBe('0');

		setInputText(inputElement, '0,025');
		await expect.poll(getValueOutput).toBe('0.03');

		setInputText(inputElement, '0,024');
		await expect.poll(getValueOutput).toBe('0.02');

		setInputText(inputElement, '0,0000005');
		await expect.poll(getValueOutput).toBe('0');

		inputElement.blur();
		await expect.poll(() => inputElement.value).toBe('0,00 €');
	});

	it('rounds typed localized currency decimals on commit', async () => {
		const screen = await render(NumberFieldTest, {
			formatOptions: { style: 'currency', currency: 'EUR' },
			locale: 'fr-FR'
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		await userEvent.type(inputElement, '0,025');

		await expect.poll(getValueOutput).toBe('0.03');
		expect(inputElement).toHaveValue('0,025');

		inputElement.blur();

		await expect.poll(() => inputElement.value).toBe('0,03 €');
		await expect.poll(getValueOutput).toBe('0.03');
	});

	it('rounds plain decimal values to maximumFractionDigits', async () => {
		const screen = await render(NumberFieldTest, {
			formatOptions: { maximumFractionDigits: 2 }
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '0.024');
		await expect.poll(getValueOutput).toBe('0.02');

		setInputText(inputElement, '0.025');
		await expect.poll(getValueOutput).toBe('0.03');
	});

	it('parses percent values as literal numbers', async () => {
		const screen = await render(NumberFieldTest, {
			formatOptions: { style: 'percent', maximumFractionDigits: 0 }
		});
		const input = screen.getByRole('spinbutton', { name: 'Amount' });

		setInputText(input.element() as HTMLInputElement, '50');

		await expect.poll(getValueOutput).toBe('50');
	});

	it('parses decimal percent values when fraction digits are allowed', async () => {
		const screen = await render(NumberFieldTest, {
			formatOptions: { style: 'percent', maximumFractionDigits: 1 }
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '0.5');
		await expect.poll(getValueOutput).toBe('0.5');

		inputElement.blur();
		await expect.poll(() => inputElement.value).toBe('0.5%');
	});

	it.each<[string, number, Intl.NumberFormatOptions | undefined]>([
		['has more digits than its text', 1234.56789, undefined],
		['is big and has a compact text', 1234567, { notation: 'compact' }]
	])('keeps a value that %s when the focus passes', async (_, value, formatOptions) => {
		const onChange = vi.fn();
		const screen = await render(NumberFieldTest, { value, formatOptions, onChange });
		const input = screen.getByRole('spinbutton', { name: 'Amount' }).element() as HTMLInputElement;
		const text = input.value;

		await userEvent.click(input);
		await userEvent.keyboard('{Enter}');
		await userEvent.tab();

		await expect.element(input).not.toHaveFocus();
		expect(input.value).toBe(text);
		expect(getValueOutput()).toBe(String(value));
		expect(onChange).not.toHaveBeenCalled();
	});

	it('clamps a value of the page to the range when the focus leaves', async () => {
		const screen = await render(NumberFieldTest, { value: 15, max: 10 });
		const input = screen.getByRole('spinbutton', { name: 'Amount' }).element() as HTMLInputElement;

		await userEvent.click(input);
		await userEvent.tab();

		await expect.poll(getValueOutput).toBe('10');
		expect(input.value).toBe('10');
	});

	it('normalizes decimal-looking percent input when fraction digits are not allowed', async () => {
		const screen = await render(NumberFieldTest, {
			formatOptions: { style: 'percent', maximumFractionDigits: 0 }
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '0.5');
		await expect.poll(getValueOutput).toBe('5');

		inputElement.blur();
		await expect.poll(() => inputElement.value).toBe('5%');
	});

	it('rounds percent decimals with an integer part instead of concatenating digits', async () => {
		const screen = await render(NumberFieldTest, {
			formatOptions: { style: 'percent', maximumFractionDigits: 0 }
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '12.5');
		await expect.poll(getValueOutput).toBe('13');

		inputElement.blur();
		await expect.poll(() => inputElement.value).toBe('13%');
	});

	it('rounds negative decimals symmetrically to positive ones', async () => {
		const screen = await render(NumberFieldTest, {
			formatOptions: { maximumFractionDigits: 2 }
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '0.025');
		await expect.poll(getValueOutput).toBe('0.03');

		setInputText(inputElement, '-0.025');
		await expect.poll(getValueOutput).toBe('-0.03');

		setInputText(inputElement, '-0.024');
		await expect.poll(getValueOutput).toBe('-0.02');
	});

	it('uses percent default fraction digits when maximumFractionDigits is omitted', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 25,
			formatOptions: { style: 'percent' }
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		expect(inputElement).toHaveValue('25%');

		setInputText(inputElement, '0.5');
		await expect.poll(getValueOutput).toBe('5');

		inputElement.blur();
		await expect.poll(() => inputElement.value).toBe('5%');
	});

	it('parses Devanagari digits from Hindi locale', async () => {
		const screen = await render(NumberFieldTest, { locale: 'hi-IN-u-nu-deva' });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '१२३.४५');

		await expect.poll(getValueOutput).toBe('123.45');
		expect(inputElement.getAttribute('aria-valuenow')).toBe('123.45');
	});

	it('parses Arabic-Indic digits from Arabic locale', async () => {
		const screen = await render(NumberFieldTest, { locale: 'ar-EG-u-nu-arab' });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '٩٬٨٧٦٫٥');

		await expect.poll(getValueOutput).toBe('9876.5');
		expect(inputElement.getAttribute('aria-valuenow')).toBe('9876.5');
	});

	it('parses full-width digits typed through a Japanese IME', async () => {
		const screen = await render(NumberFieldTest, { locale: 'ja-JP' });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '１２３');

		await expect.poll(getValueOutput).toBe('123');
		expect(inputElement.getAttribute('aria-valuenow')).toBe('123');
	});

	it('parses pasted full-width digits regardless of locale', async () => {
		const screen = await render(NumberFieldTest, { locale: 'en-US' });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '１２３.５');

		await expect.poll(getValueOutput).toBe('123.5');
	});

	it('increments and decrements with buttons', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 1, step: 2 });

		await screen.getByRole('button', { name: 'Increment' }).click();
		await expect.poll(getValueOutput).toBe('3');

		await screen.getByRole('button', { name: 'Decrement' }).click();
		await expect.poll(getValueOutput).toBe('1');
	});

	it('rounds stepper updates to the displayed fraction digits', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 0,
			step: 0.005,
			formatOptions: { maximumFractionDigits: 2 }
		});

		await screen.getByRole('button', { name: 'Increment' }).click();

		await expect.poll(getValueOutput).toBe('0.01');
	});

	it('keeps real focus on the input when steppers are clicked', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 1 });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;
		const group = document.querySelector('[data-number-field-group="true"]');
		const root = document.querySelector('[data-number-field-root="true"]');

		await screen.getByRole('button', { name: 'Increment' }).click();

		await expect.poll(() => document.activeElement).toBe(inputElement);
		expect(inputElement.getAttribute('data-focused')).toBe('true');
		expect(group?.getAttribute('data-focus-within')).toBe('true');
		expect(root?.getAttribute('data-focus-within')).toBe('true');
		expect(group?.getAttribute('data-focused')).toBeNull();
		expect(root?.getAttribute('data-focused')).toBeNull();
	});

	it('keeps steppers out of the tab order', async () => {
		const screen = await render(NumberFieldTest);
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		expect(
			screen.getByRole('button', { name: 'Increment' }).element()?.getAttribute('tabindex')
		).toBe('-1');
		expect(
			screen.getByRole('button', { name: 'Decrement' }).element()?.getAttribute('tabindex')
		).toBe('-1');

		await userEvent.tab();
		expect(document.activeElement?.textContent).toBe('Before');
		await userEvent.tab();
		expect(document.activeElement).toBe(inputElement);
	});

	it('steps on a press of a screen reader after a mouse press that got no click', async () => {
		const screen = await render(NumberFieldTest, { value: 9, max: 10 });
		const input = screen.getByRole('spinbutton', { name: 'Amount' });
		const increment = screen.getByRole('button', { name: 'Increment' });

		// The button is disabled at the maximum, so the browser sends no click for this press.
		await userEvent.click(increment);
		await expect.element(input).toHaveValue('10');
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(input).toHaveValue('9');

		// A screen reader sends only a click.
		(increment.element() as HTMLButtonElement).click();
		await expect.element(input).toHaveValue('10');
	});

	it('repeats stepping while a stepper is held', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 0 });
		const increment = screen.getByRole('button', { name: 'Increment' }).element();

		increment?.dispatchEvent(pointerEvent('pointerdown', 0));
		// Held until it repeats: with a fixed time, a slow machine releases before the first repeat.
		await expect.poll(() => Number(getValueOutput())).toBeGreaterThan(1);
		increment?.dispatchEvent(pointerEvent('pointerup', 0));
	});

	describe('with a finger', () => {
		it('does not step, and does not take the focus, when the touch becomes a scroll', async () => {
			const screen = await render(NumberFieldTest, { defaultValue: 5 });
			const increment = screen.getByRole('button', { name: 'Increment' }).element();

			// A finger that starts on a stepper and moves to scroll the page ends in `pointercancel`.
			increment?.dispatchEvent(pointerEvent('pointerdown', 0, 'touch'));
			await wait(50);
			increment?.dispatchEvent(pointerEvent('pointercancel', 0, 'touch'));
			await wait(500);

			expect(getValueOutput()).toBe('5');
			expect(document.activeElement).not.toBe(screen.getByRole('spinbutton').element());
		});

		it('steps once at the end of a tap, and leaves the keyboard of the phone closed', async () => {
			const screen = await render(NumberFieldTest, { defaultValue: 5 });
			const increment = screen.getByRole('button', { name: 'Increment' }).element() as HTMLElement;

			increment.dispatchEvent(pointerEvent('pointerdown', 0, 'touch'));
			// The press alone does nothing: the user can still scroll away.
			expect(getValueOutput()).toBe('5');
			increment.dispatchEvent(pointerEvent('pointerup', 0, 'touch'));
			// The browser sends the mouse events of a tap after the finger lifts.
			increment.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
			increment.click();

			await expect.poll(getValueOutput).toBe('6');
			expect(document.activeElement).not.toBe(screen.getByRole('spinbutton').element());
		});

		it('steps and repeats while it is held, and the click that ends the hold steps no more', async () => {
			const screen = await render(NumberFieldTest, { defaultValue: 0 });
			const increment = screen.getByRole('button', { name: 'Increment' }).element() as HTMLElement;

			increment.dispatchEvent(pointerEvent('pointerdown', 0, 'touch'));
			await wait(520);
			increment.dispatchEvent(pointerEvent('pointerup', 0, 'touch'));
			const held = getValueOutput();
			increment.click();

			expect(Number(held)).toBeGreaterThan(0);
			expect(getValueOutput()).toBe(held);
		});
	});

	it('stops held increment at max', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 4, min: 0, max: 5 });
		const increment = screen.getByRole('button', { name: 'Increment' }).element();

		increment?.dispatchEvent(pointerEvent('pointerdown', 0));
		await wait(650);
		increment?.dispatchEvent(pointerEvent('pointerup', 0));

		await expect.poll(getValueOutput).toBe('5');
		expect(increment?.getAttribute('data-disabled')).toBe('true');
	});

	it('stops held decrement at min', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 1, min: 0, max: 5 });
		const decrement = screen.getByRole('button', { name: 'Decrement' }).element();

		decrement?.dispatchEvent(pointerEvent('pointerdown', 0));
		await wait(650);
		decrement?.dispatchEvent(pointerEvent('pointerup', 0));

		await expect.poll(getValueOutput).toBe('0');
		expect(decrement?.getAttribute('data-disabled')).toBe('true');
	});

	it('clears the hold repeat at max and does not resume when the value moves away', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 4, min: 0, max: 5 });
		const increment = screen.getByRole('button', { name: 'Increment' }).element();
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		// The button disables itself at max, which can suppress its own pointerup,
		// so the hold ends without clearRepeatTimers ever running on the button.
		increment?.dispatchEvent(pointerEvent('pointerdown', 0));
		await expect.poll(getValueOutput).toBe('5');
		await wait(650);

		inputElement.focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(getValueOutput).toBe('4');

		await wait(200);
		expect(getValueOutput()).toBe('4');
	});

	it('stops the hold repeat when pointerup happens outside the button', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 0 });
		const increment = screen.getByRole('button', { name: 'Increment' }).element();

		increment?.dispatchEvent(pointerEvent('pointerdown', 0));
		await wait(520);
		window.dispatchEvent(pointerEvent('pointerup', 0));

		const valueAfterStop = getValueOutput();
		expect(Number(valueAfterStop)).toBeGreaterThan(1);

		await wait(180);
		expect(getValueOutput()).toBe(valueAfterStop);
	});

	it('stops repeat timers on pointer release', async () => {
		await expectRepeatStopsOn('pointerup');
	});

	it('stops repeat timers on pointer cancel', async () => {
		await expectRepeatStopsOn('pointercancel');
	});

	it('stops repeat timers on pointer leave', async () => {
		await expectRepeatStopsOn('pointerleave');
	});

	it('supports keyboard stepping and min/max shortcuts', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 5, min: 0, max: 20, step: 2 });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(getValueOutput).toBe('7');

		await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
		await expect.poll(getValueOutput).toBe('17');

		// PageUp/PageDown step by largeStep (10 by default), matching Shift+Arrow,
		// per the APG spinbutton pattern. Previously they stepped by the base step.
		await userEvent.keyboard('{PageDown}');
		await expect.poll(getValueOutput).toBe('7');

		await userEvent.keyboard('{Home}');
		await expect.poll(getValueOutput).toBe('0');

		await userEvent.keyboard('{End}');
		await expect.poll(getValueOutput).toBe('20');
	});

	it('commits localized min and max values on Home and End in dot-grouping locales', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 2,
			min: 0.5,
			max: 1234.5,
			locale: 'de-DE'
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		await userEvent.keyboard('{Home}');

		await expect.poll(getValueOutput).toBe('0.5');
		expect(inputElement).toHaveValue('0,5');
		expect(inputElement.getAttribute('data-input-state')).toBe('synced');

		await userEvent.keyboard('{End}');

		await expect.poll(getValueOutput).toBe('1234.5');
		expect(inputElement).toHaveValue('1.234,5');
		expect(inputElement.getAttribute('data-input-state')).toBe('synced');
	});

	it('applies smallStep on Ctrl+Arrow even when snapOnStep is enabled', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 10,
			step: 1,
			smallStep: 0.1,
			snapOnStep: true
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		await userEvent.keyboard('{Control>}{ArrowUp}{/Control}');
		await expect.poll(getValueOutput).toBe('10.1');

		await userEvent.keyboard('{Control>}{ArrowDown}{/Control}');
		await expect.poll(getValueOutput).toBe('10');
	});

	it('keeps trailing decimal drafts partial and commits the typed integer on blur', async () => {
		const screen = await render(NumberFieldTest);
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		await userEvent.type(inputElement, '1.');

		await expect.poll(() => inputElement.getAttribute('data-input-state')).toBe('partial');
		expect(inputElement).toHaveValue('1.');
		expect(inputElement.getAttribute('aria-invalid')).toBeNull();
		expect(inputElement.getAttribute('data-invalid')).toBeNull();

		inputElement.blur();

		await expect.poll(getValueOutput).toBe('1');
		await expect.poll(() => inputElement.value).toBe('1');
		expect(inputElement.getAttribute('data-input-state')).toBe('synced');
	});

	it('marks pasted scientific notation as invalid instead of reparsing the residue', async () => {
		const changes: Array<number | null> = [];
		const screen = await render(NumberFieldTest, {
			defaultValue: 2,
			onChange: (value) => changes.push(value)
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '1e5');

		await expect.poll(() => inputElement.getAttribute('data-input-state')).toBe('invalid');
		expect(inputElement).toHaveValue('1e5');
		expect(inputElement.getAttribute('data-invalid')).toBe('true');
		expect(inputElement.getAttribute('aria-invalid')).toBe('true');
		expect(getValueOutput()).toBe('2');
		expect(changes).toEqual([]);
	});

	it('updates from wheel only when wheel scrub is enabled', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 1, allowWheelScrub: true });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		await userEvent.hover(inputElement);
		inputElement.dispatchEvent(
			new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -1 })
		);

		await expect.poll(getValueOutput).toBe('2');
	});

	it('updates from pointer scrub', async () => {
		await render(NumberFieldTest, { defaultValue: 1 });
		const scrubArea = document.querySelector('[data-testid="scrub-area"]');

		scrubArea?.dispatchEvent(pointerEvent('pointerdown', 0));
		scrubArea?.dispatchEvent(pointerEvent('pointermove', 6));
		scrubArea?.dispatchEvent(pointerEvent('pointerup', 6));

		await expect.poll(getValueOutput).toBe('4');
	});

	it('does not scrub in a disabled fieldset', async () => {
		const fieldset = mountInDisabledFieldset(NumberFieldTest, { value: 5 });
		const scrub = page.getByTestId('scrub-area').element();
		const drag = () => {
			scrub.dispatchEvent(pointerEvent('pointerdown', 0));
			scrub.dispatchEvent(pointerEvent('pointermove', 8));
			scrub.dispatchEvent(pointerEvent('pointerup', 8));
			flushSync();
		};

		drag();
		expect(getValueOutput()).toBe('5');

		fieldset.disabled = false;
		drag();
		expect(getValueOutput()).toBe('9');
	});

	it('applies touch-action none inline on the scrub area', async () => {
		await render(NumberFieldTest, { defaultValue: 1 });
		const scrubArea = document.querySelector<HTMLElement>('[data-testid="scrub-area"]');

		expect(scrubArea?.style.touchAction).toBe('none');
	});

	it('ignores right-click releases on the scrub area without committing the draft', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 1 });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;
		const scrubArea = document.querySelector('[data-testid="scrub-area"]');

		setInputText(inputElement, '5.');
		await expect.poll(() => inputElement.getAttribute('data-input-state')).toBe('partial');

		const rightClickEvent = (type: string) =>
			new PointerEvent(type, {
				bubbles: true,
				cancelable: true,
				pointerId: 2,
				button: 2,
				clientX: 0
			});
		scrubArea?.dispatchEvent(rightClickEvent('pointerdown'));
		scrubArea?.dispatchEvent(rightClickEvent('pointerup'));

		await wait(80);
		expect(inputElement).toHaveValue('5.');
		expect(inputElement.getAttribute('data-input-state')).toBe('partial');
		expect(getValueOutput()).toBe('1');
	});

	it('re-evaluates a stale out-of-range draft when max is raised', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: null, min: 0, max: 10 });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		inputElement.focus();
		setInputText(inputElement, '99');

		await expect.poll(() => inputElement.getAttribute('data-input-state')).toBe('out-of-range');
		expect(getValueOutput()).toBe('null');

		await screen.rerender({ max: 100 });

		await expect.poll(() => inputElement.getAttribute('data-input-state')).toBe('synced');
		await expect.poll(getValueOutput).toBe('99');
		expect(inputElement).toHaveValue('99');
		expect(inputElement.getAttribute('data-invalid')).toBeNull();
	});

	it('submits the raw number value when name is provided', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 25,
			name: 'amount',
			formatOptions: { style: 'currency', currency: 'USD' }
		});

		await screen.getByRole('button', { name: 'Submit' }).click();

		expect(document.querySelector('[data-form-entries]')?.textContent).toBe('{"amount":"25"}');
	});

	it('blocks form submission when required value is empty', async () => {
		const screen = await render(NumberFieldTest, { required: true, name: 'amount' });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		await screen.getByRole('button', { name: 'Submit' }).click();

		expect(inputElement.checkValidity()).toBe(false);
		expect(document.querySelector('[data-form-entries]')?.textContent).toBe('');
	});

	it('blocks form submission for invalid draft text', async () => {
		const screen = await render(NumberFieldTest, { defaultValue: 5, name: 'amount' });
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '1.2.3');
		await expect.poll(() => inputElement.checkValidity()).toBe(false);
		await screen.getByRole('button', { name: 'Submit' }).click();

		expect(document.querySelector('[data-form-entries]')?.textContent).toBe('');
	});

	it('blocks form submission for out-of-range values when allowed to type them', async () => {
		const screen = await render(NumberFieldTest, {
			defaultValue: 5,
			min: 0,
			max: 10,
			allowOutOfRange: true,
			name: 'amount'
		});
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		setInputText(inputElement, '99');
		await expect.poll(() => inputElement.checkValidity()).toBe(false);
		await screen.getByRole('button', { name: 'Submit' }).click();

		expect(document.querySelector('[data-form-entries]')?.textContent).toBe('');
	});

	it('maps aria-invalid on Root to group and input invalid attributes', async () => {
		const screen = await render(NumberFieldTest, { 'aria-invalid': 'true' });
		const input = screen.getByRole('spinbutton', { name: 'Amount' });
		const group = document.querySelector('[data-number-field-group="true"]');

		expect(input.element()?.getAttribute('aria-invalid')).toBe('true');
		expect(input.element()?.getAttribute('data-invalid')).toBe('true');
		expect(group?.getAttribute('data-invalid')).toBe('true');
	});

	it('maps invalid, required, disabled, and readonly state to accessible attributes', async () => {
		const screen = await render(NumberFieldTest, {
			invalid: true,
			required: true,
			disabled: true,
			readonly: true
		});
		const input = screen.getByRole('spinbutton', { name: 'Amount' });

		expect(input.element()?.getAttribute('aria-invalid')).toBe('true');
		expect(input.element()?.getAttribute('aria-required')).toBe('true');
		expect(input.element()?.getAttribute('aria-disabled')).toBe('true');
		expect(input.element()?.getAttribute('aria-readonly')).toBe('true');
		expect(input.element()?.getAttribute('data-disabled')).toBe('true');
	});

	it('follows the focus-visible data attribute contract', async () => {
		const screen = await render(NumberFieldTest);
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		await userEvent.tab();
		await userEvent.tab();

		await expect.poll(() => inputElement.getAttribute('data-focus-visible')).toBe('true');
		expectFocusVisibleImpliesFocused(inputElement);
		expect(document.querySelectorAll('[data-focused="true"]')).toHaveLength(1);
		expect(document.querySelectorAll('[data-focus-visible="true"]')).toHaveLength(1);
		expectNoFalseFocusAttributes(document);
	});

	it('scopes focus state attributes to the input and focus-within to containers', async () => {
		const screen = await render(NumberFieldTest);
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;
		const root = document.querySelector('[data-number-field-root="true"]');
		const group = document.querySelector('[data-number-field-group="true"]');
		const increment = screen.getByRole('button', { name: 'Increment' }).element();
		const decrement = screen.getByRole('button', { name: 'Decrement' }).element();

		await userEvent.tab();
		await userEvent.tab();

		await expect.poll(() => inputElement.getAttribute('data-focus-visible')).toBe('true');
		expect(inputElement.getAttribute('data-focused')).toBe('true');
		expect(root?.getAttribute('data-focus-within')).toBe('true');
		expect(group?.getAttribute('data-focus-within')).toBe('true');

		expect(root?.getAttribute('data-focused')).toBeNull();
		expect(root?.getAttribute('data-focus-visible')).toBeNull();
		expect(group?.getAttribute('data-focused')).toBeNull();
		expect(group?.getAttribute('data-focus-visible')).toBeNull();
		expect(increment?.getAttribute('data-focused')).toBeNull();
		expect(increment?.getAttribute('data-focus-visible')).toBeNull();
		expect(decrement?.getAttribute('data-focused')).toBeNull();
		expect(decrement?.getAttribute('data-focus-visible')).toBeNull();
		expect(
			document.querySelectorAll('[data-focused="true"]:not([data-number-field-input="true"])')
		).toHaveLength(0);
		expect(
			document.querySelectorAll('[data-focus-visible="true"]:not([data-number-field-input="true"])')
		).toHaveLength(0);
	});

	// The modality can change while the element already holds focus, and no focus event fires
	// to report it. A key that the component ignores must bring the ring back, the same as in
	// React Aria and Base UI.
	it('shows the focus in its group in a shadow root too', async () => {
		const host = document.body.appendChild(document.createElement('div'));
		const target = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
		const app = mount(NumberFieldTest, { target, props: { value: 1 } });
		const group = target.querySelector<HTMLElement>('[data-number-field-group]')!;

		await userEvent.click(target.querySelector('[data-number-field-input]')!);
		await userEvent.keyboard('{ArrowUp}');

		await expect.element(group).toHaveAttribute('data-focus-within', 'true');
		expect(target.querySelector('[data-focus-visible]')).not.toBeNull();
		await unmount(app);
		host.remove();
	});

	it('shows the focus ring when a key press follows a pointer press', async () => {
		const screen = await render(NumberFieldTest);
		const inputElement = screen
			.getByRole('spinbutton', { name: 'Amount' })
			.element() as HTMLInputElement;

		await userEvent.click(inputElement);
		await expect.poll(() => inputElement.getAttribute('data-focused')).toBe('true');
		expect(inputElement.getAttribute('data-focus-visible')).toBeNull();

		await userEvent.keyboard('{F9}');
		await expect.poll(() => inputElement.getAttribute('data-focus-visible')).toBe('true');
	});
});
