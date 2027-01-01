import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { CASES, read, settle } from '../test-utils/form-reset-cases.js';
import FormResetTest, { type ControlName } from './form-reset-test.svelte';
import KeptPropTest, { type StateName } from './kept-prop-test.svelte';

// The parent gives a value with no binding, and then a different one. The user goes back to the
// value that the parent had before: Svelte took this write for no change, and it was lost.

/** For each control, the value that its `change` gives it. */
const CHANGED: Partial<Record<ControlName, unknown>> = {
	Checkbox: false,
	CheckboxGroup: ['pear'],
	ColorPicker: '#00ff00',
	ComboBox: 'pear',
	DatePicker: '2027-03-15',
	Input: 'other',
	Mention: 'other',
	NumberField: 40,
	PinInput: '1234',
	RadioGroup: 'pear',
	Rating: 3,
	SearchField: 'other',
	Select: 'pear',
	SelectMultiple: ['apple', 'pear'],
	Switch: false,
	TextArea: 'other',
	TimePicker: '23:45'
};

type StateCase = [state: StateName, prop: string, earlier: unknown, next: unknown, shown: string];
const STATES: StateCase[] = [
	['Accordion', 'value', ['one'], [], '[aria-expanded=true]'],
	['Collapsible', 'open', true, false, '[aria-expanded=true]'],
	['Dialog', 'open', true, false, '[aria-expanded=true]'],
	['Drawer', 'open', true, false, '[aria-expanded=true]'],
	['ListBox', 'value', new Set(['one']), new Set(['two']), '[role=option][aria-selected=true]'],
	['Menu', 'open', true, false, '[aria-expanded=true]'],
	['Popover', 'open', true, false, '[aria-expanded=true]'],
	['Tabs', 'value', 'one', 'two', '[role=tab][aria-selected=true]'],
	['Toggle', 'selected', true, false, '[aria-pressed=true]'],
	['ToggleGroup', 'value', ['one'], ['two'], '[aria-checked=true], [aria-pressed=true]']
];

describe('the user goes back to the value that the parent had before', () => {
	it.each(Object.keys(CHANGED) as ControlName[])('in %s', async (control) => {
		const prop = control === 'Checkbox' || control === 'Switch' ? 'checked' : 'value';
		const { first, change } = CASES[control];
		const { rerender } = await render(FormResetTest, {
			control,
			style: 'default',
			first: undefined,
			more: { [prop]: CHANGED[control] }
		});
		await settle();
		const earlier = read();
		await rerender({ more: { [prop]: first } });
		await settle();
		expect(read()).not.toEqual(earlier);
		await change();
		// Neither the focus nor the pointer is a part of the value.
		(document.activeElement as HTMLElement | null)?.blur();
		await userEvent.unhover(document.body);
		await settle();
		if (prop === 'checked') {
			const input = page.getByRole(control === 'Switch' ? 'switch' : 'checkbox').first();
			expect(input.element().getAttribute('aria-checked')).toBe('false');
		} else expect(read()).toEqual(earlier);
	});

	it.each(STATES)('in %s', async (state, prop, earlier, next, shown) => {
		const more = (value: unknown) => ({
			[prop]: value,
			...(state === 'ListBox' && { selectionMode: 'single' })
		});
		const text = () => document.querySelector(shown)?.textContent?.trim() ?? null;
		const { rerender } = await render(KeptPropTest, { state, more: more(earlier) });
		await expect.poll(text).toBe('one');
		await rerender({ more: more(next) });
		await expect.poll(text).not.toBe('one');
		await userEvent.click(page.getByText('one', { exact: true }).first());
		await expect.poll(text).toBe('one');
	});
});
