import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { CONTROLS } from '../test-utils/form-controls.js';
import { CASES, read, settle } from '../test-utils/form-reset-cases.js';
import FormResetTest from './form-reset-test.svelte';

/** The prop that carries the value of the control. */
const valueProp = (control: string) =>
	control === 'Autocomplete'
		? 'inputValue'
		: control === 'Command'
			? 'query'
			: control === 'Checkbox' || control === 'Switch'
				? 'checked'
				: 'value';

describe('a control with a spread that changes', () => {
	describe.each(CONTROLS)('%s', (control) => {
		const { first, change } = CASES[control];

		it('keeps what the user did, from no value', async () => {
			const props = { control, style: 'default' as const, first };
			const { rerender } = await render(FormResetTest, { ...props, more: { 'data-n': 1 } });
			await settle();
			const before = read();
			await change();
			await settle();
			const changed = read();
			expect(changed).not.toEqual(before);
			await rerender({ more: { 'data-n': 2 } });
			await settle();
			expect(read()).toEqual(changed);
			await rerender({ disabled: true });
			await rerender({ disabled: false });
			await settle();
			expect(read()).toEqual(changed);
		});

		it('keeps what the user did, from a value that does not change', async () => {
			const value = control === 'Autocomplete' ? (first as { text: string }).text : first;
			const props = { control, style: 'default' as const, first: undefined };
			const more = { [valueProp(control)]: value };
			const { rerender } = await render(FormResetTest, {
				...props,
				more: { ...more, 'data-n': 1 }
			});
			await settle();
			const before = read();
			await change();
			await settle();
			const changed = read();
			expect(changed).not.toEqual(before);
			await rerender({ more: { ...more, 'data-n': 2 } });
			await settle();
			expect(read()).toEqual(changed);
		});
	});
});

describe('the warning for a control with a value and a default value', () => {
	const WARNS = ['ColorPicker', 'ComboBox', 'PinInput', 'Rating', 'Select', 'Slider'] as const;

	it.each(WARNS)('%s gives it only when the consumer gives the two', async (control) => {
		const { first, change } = CASES[control];
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const count = () => warn.mock.calls.filter(([text]) => /Both "value"/.test(text)).length;
		try {
			const { unmount } = await render(FormResetTest, { control, style: 'default', first });
			await change();
			await settle();
			expect(count()).toBe(0);
			unmount();
			await render(FormResetTest, { control, style: 'default', first, more: { value: first } });
			await settle();
			expect(count()).toBe(1);
		} finally {
			warn.mockRestore();
		}
	});
});

it.each(['Switch', 'Checkbox'] as const)(
	'%s shows the first press on `checked`',
	async (control) => {
		await render(FormResetTest, { control, style: 'default', more: { checked: true } });
		await settle();
		const before = read();
		await CASES[control].change();
		await settle();
		expect(read()).not.toEqual(before);
		expect(read().sent).toEqual([]);
	}
);
