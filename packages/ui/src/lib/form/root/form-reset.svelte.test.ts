import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import FormResetTest, { type Style } from '../../primitives/form-reset-test.svelte';
import { CONTROLS } from '../../test-utils/form-controls.js';
import { byId, CASES, read, settle } from '../../test-utils/form-reset-cases.js';

const STYLES: Style[] = ['default', 'bind'];
const TABLE = CONTROLS.flatMap((control) => STYLES.map((style) => [control, style] as const));

const reset = async () => {
	await userEvent.click(page.getByRole('button', { name: 'Reset' }));
	await settle();
};

/** The value in each place, and the state of the field. */
function readField() {
	const field = byId('field');
	return {
		...read(),
		names: [...new FormData(byId('form') as HTMLFormElement).keys()],
		dirty: field.hasAttribute('data-dirty'),
		touched: field.hasAttribute('data-touched'),
		invalid: field.hasAttribute('data-invalid'),
		error: byId('error').textContent?.trim()
	};
}

describe.each(TABLE)('%s, %s, in a field of a form', (control, style) => {
	const { first, change } = CASES[control];

	async function changeAll(onreset?: (event: Event) => void) {
		const props = { control, style, first, inField: true, onreset };
		const screen = await render(FormResetTest, props);
		await settle();
		const before = readField();
		expect(before).toMatchObject({ dirty: false, touched: false, invalid: false, error: '' });
		expect(before.names[0]).toMatch(/^value/);
		await change();
		// The focus leaves the control, thus the field is touched. Safari does not focus a button on
		// a press, so the test puts the focus there.
		const field = byId('field');
		if (!field.contains(document.activeElement)) field.querySelector('button')?.focus();
		(document.activeElement as HTMLElement).blur();
		await screen.rerender({ ...props, errors: { value: 'Taken' } });
		await settle();
		const changed = readField();
		expect(changed).toMatchObject({ dirty: true, touched: true, invalid: true, error: 'Taken' });
		return { before, changed };
	}

	it('goes back to the first value and the first state', async () => {
		const { before } = await changeAll();
		await reset();
		expect(readField()).toEqual(before);

		// The field follows the user again.
		await change();
		await settle();
		expect(byId('field').hasAttribute('data-dirty')).toBe(true);
	});

	it('changes nothing when a handler stops the reset', async () => {
		const { changed } = await changeAll((event) => event.preventDefault());
		await reset();
		// The press on the button moved the focus only.
		expect(readField()).toEqual(changed);
	});
});
