import ContentTest from './date-picker-trigger-content-test.svelte';
import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DatePickerTest from '../root/date-picker-test.svelte';
import IconTriggers from './date-picker-trigger-icon-test.svelte';

describe('DatePicker.Trigger', () => {
	afterEach(() => {
		const dialogs = document.querySelectorAll('[role="dialog"]');
		dialogs.forEach((dialog) => dialog.remove());
	});

	it('has aria-haspopup="dialog"', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		expect(trigger.element()?.getAttribute('aria-haspopup')).toBe('dialog');
	});

	it('toggles aria-expanded when clicked', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });
		const triggerElement = trigger.element();

		expect(triggerElement?.getAttribute('aria-expanded')).toBe('false');
		await trigger.click();
		await expect.poll(() => triggerElement?.getAttribute('aria-expanded')).toBe('true');
	});

	it('sets data-pressed while the trigger pointer is held before opening', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });
		const triggerElement = trigger.element();

		triggerElement?.dispatchEvent(
			new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 })
		);

		await expect.poll(() => triggerElement?.getAttribute('data-pressed')).toBe('true');
		expect(triggerElement?.getAttribute('aria-expanded')).toBe('false');

		triggerElement?.dispatchEvent(
			new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 })
		);
		await expect.poll(() => triggerElement?.getAttribute('data-pressed')).toBeNull();
	});

	it('does not focus date input segments when clicked with mouse', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		await trigger.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		expect(
			document.querySelector('[data-date-picker-segment="true"][data-focused="true"]')
		).toBeNull();
	});

	it('moves focus to last segment with ArrowLeft', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		trigger.element()?.focus();
		trigger
			.element()
			?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));

		await expect.poll(() => document.activeElement?.getAttribute('data-type')).toBe('year');
		await expect
			.poll(() => document.activeElement?.getAttribute('data-focus-visible'))
			.toBe('true');
	});

	it('does not open when disabled', async () => {
		const screen = await render(DatePickerTest, { disabled: true });
		const trigger = screen.getByRole('button', { name: 'Open calendar' });

		trigger.element()?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		expect(trigger.element()?.getAttribute('data-disabled')).toBe('true');
		expect(trigger.element()?.hasAttribute('disabled')).toBe(true);
		expect(document.querySelector('[data-focus-within="true"]')).toBeNull();
	});

	it('is not rendered when readOnly', async () => {
		await render(DatePickerTest, { readonly: true });

		expect(document.querySelector('button[aria-haspopup="dialog"]')).toBeNull();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
	});
	// The trigger registers itself in an effect. setTriggerRef read triggerRef there, and the
	// effect then depended on the value that it wrote: each run cleared the ref in the cleanup and
	// set it again, and Svelte stopped the loop with effect_update_depth_exceeded.
	it('does not loop on the trigger ref when it mounts or when the value changes', async () => {
		const errors: string[] = [];
		const onError = (event: ErrorEvent) => errors.push(String(event.message));
		window.addEventListener('error', onError);
		try {
			const screen = await render(DatePickerTest);
			const trigger = screen.getByRole('button', { name: 'Open calendar' });
			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
			await userEvent.keyboard('{Escape}');
			await userEvent.keyboard('{Shift>}{Tab}{/Shift}2');
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(errors.filter((message) => message.includes('effect_update_depth_exceeded'))).toEqual(
				[]
			);
		} finally {
			window.removeEventListener('error', onError);
		}
	});
});

describe('Trigger names of the pickers', () => {
	const name = (id: string) =>
		document.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.getAttribute('aria-label');

	it('names an icon-only trigger in the locale of the picker', async () => {
		await render(IconTriggers, { locale: 'es-ES' });
		await expect.poll(() => name('date')).toBe('Elegir fecha');
		expect(name('range')).toBe('Elegir fecha');
		expect(name('time')).toBe('Elegir hora');
	});

	it('names an icon-only trigger in English with no locale of its own', async () => {
		await render(IconTriggers);
		await expect.poll(() => name('date')).toBe('Choose date');
		expect(name('time')).toBe('Choose time');
	});

	it('keeps the name that the consumer gives', async () => {
		await render(IconTriggers, { label: 'Pick a day' });
		await expect.poll(() => name('date')).toBe('Pick a day');
		expect(name('range')).toBe('Pick a day');
		expect(name('time')).toBe('Pick a day');
	});

	it('leaves a trigger that has text with its text as the name', async () => {
		const screen = await render(DatePickerTest);
		const trigger = screen.getByRole('button', { name: 'Open calendar' }).element();
		expect(trigger.hasAttribute('aria-label')).toBe(false);
	});
});

describe('Trigger name that follows the content', () => {
	const trigger = () => document.querySelector<HTMLElement>('[data-testid="trigger"]')!;

	it.each(['img', 'svg', 'inner'] as const)(
		'gives no default when the content names itself (%s)',
		async (content) => {
			await render(ContentTest, { content });
			// The default is set once the button is in the page; wait for the frame.
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(trigger().hasAttribute('aria-label')).toBe(false);
		}
	);

	it('names an empty trigger, and drops the name when the date shows up', async () => {
		const screen = await render(ContentTest, { content: 'later', shown: false });
		await expect.poll(() => trigger().getAttribute('aria-label')).toBe('Choose date');

		await screen.rerender({ content: 'later', shown: true });
		await expect.poll(() => trigger().hasAttribute('aria-label')).toBe(false);
	});
});
