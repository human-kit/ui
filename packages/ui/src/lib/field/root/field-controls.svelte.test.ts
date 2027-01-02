import { flushSync, hydrate, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, page, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import FieldControlsTest, { CONTROLS, type ControlName } from './field-controls-test.svelte';

const FIXTURE = 'src/lib/field/root/field-controls-test.svelte';
const NAMES = Object.keys(CONTROLS) as ControlName[];
// The controls that hold more than one focusable element: they get the name, not the states.
const SETS: ControlName[] = ['DatePicker', 'DateRangePicker', 'TimePicker', 'TransferList'];

const LABELABLE = 'button, input:not([type=hidden]), select, textarea';

const controlOf = (name: ControlName) => document.querySelector<HTMLElement>(CONTROLS[name])!;
const byId = (id: string) => page.getByTestId(id).element() as HTMLElement;

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;
afterEach(async () => {
	if (app) await unmount(app);
	target?.remove();
	app = target = null;
});

describe.each(NAMES)('%s in a field', (control) => {
	it('takes the name, the description and the states with no prop', async () => {
		const screen = await render(FieldControlsTest, { control });
		await tick();
		const element = controlOf(control);
		const target = document.getElementById('control')!;
		expect(target.closest('[data-testid="field"]')).not.toBeNull();
		expect(byId('label').getAttribute('for')).toBe(target.matches(LABELABLE) ? 'control' : null);
		expect(element.getAttribute('aria-labelledby')?.split(' ')).toContain(byId('label').id);
		expect(element.getAttribute('aria-describedby')?.split(' ')).toEqual([byId('description').id]);
		expect(await axeViolations(screen.container)).toBe('');

		await screen.rerender({ control, error: 'Not good', required: true });
		expect(element.getAttribute('aria-describedby')?.split(' ')).toEqual([byId('error').id]);
		expect(byId('error').textContent?.trim()).toBe('Not good');
		expect(byId('description').hidden).toBe(true);
		if (!SETS.includes(control)) {
			const invalid = element
				.closest('[data-testid="field"]')!
				.querySelector('[aria-invalid=true]');
			expect(invalid).not.toBeNull();
		}
		expect(await axeViolations(screen.container)).toBe('');

		await screen.rerender({ control, error: null, required: false });
		expect(element.getAttribute('aria-describedby')).toBe(byId('description').id);
		expect(document.querySelector('[data-testid="field"] [aria-invalid=true]')).toBeNull();
	});

	it('is disabled with the field', async () => {
		await render(FieldControlsTest, { control, disabled: true });
		await tick();
		const field = byId('field');
		// The label does not move the focus to a disabled control.
		byId('label').click();
		expect(field.contains(document.activeElement)).toBe(false);
		const form = document.createElement('form');
		field.replaceWith(form);
		form.append(field);
		expect(new FormData(form).has('value')).toBe(false);
	});

	it('gets the focus from a press on the label', async () => {
		await render(FieldControlsTest, { control });
		await userEvent.click(page.getByTestId('label'));
		expect(byId('field').contains(document.activeElement)).toBe(true);
		expect(document.activeElement?.getAttribute('aria-expanded')).not.toBe('true');
	});

	// The first render on the server compiles all of the controls.
	it('hydrates with the attributes of the server', { timeout: 60_000 }, async () => {
		target = document.createElement('div');
		const props = { control, error: 'Not good', required: true };
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const read = () => {
			const element = controlOf(control);
			return ['id', 'aria-labelledby', 'aria-describedby', 'aria-invalid', 'name'].map(
				// `Select.Value` adds its id to the name after the server.
				(name) => element.getAttribute(name)?.split(' ')[0]
			);
		};
		const server = read();
		expect(server[1]).toBe('control-field-label');
		expect(server[2]).toContain('control-field-error');
		const warn = vi.spyOn(console, 'warn');
		app = hydrate(FieldControlsTest, { target, props });
		flushSync();
		await tick();
		expect(warn.mock.calls).toEqual([]);
		warn.mockRestore();
		expect(read()).toEqual(server);
		const labelable = document.getElementById('control')!.matches(LABELABLE);
		expect(byId('label').hasAttribute('for')).toBe(labelable);
	});

	it('works with no field', async () => {
		await render(FieldControlsTest, {
			control,
			inField: control === 'native' || control === 'custom'
		});
		await tick();
		expect(controlOf(control)).not.toBeNull();
	});
});

it('disables each part of a TransferList with the field', async () => {
	const screen = await render(FieldControlsTest, { control: 'TransferList', inForm: true });
	const form = byId('form') as HTMLFormElement;
	const list = () => page.getByRole('listbox', { name: 'Available' }).element();
	const values = () => new FormData(form).getAll('value');
	await userEvent.dblClick(page.getByRole('option', { name: 'Apple' }));
	await expect.poll(values).toEqual(['apple']);

	await screen.rerender({ disabled: true });
	expect(values()).toEqual([]);
	const root = controlOf('TransferList');
	expect(root.getAttribute('aria-disabled')).toBe('true');
	expect(root.querySelectorAll('button:not(:disabled), [tabindex="0"]')).toHaveLength(0);
	for (const option of root.querySelectorAll('[role=option]')) {
		expect(option.getAttribute('aria-disabled')).toBe('true');
	}
	await userEvent.dblClick(page.getByRole('option', { name: 'Pear' }), { force: true });
	page.getByRole('button', { name: 'Move all' }).element().dispatchEvent(new MouseEvent('click'));
	await tick();
	expect(list().textContent).toContain('Pear');
	expect(await axeViolations(root)).toBe('');

	await screen.rerender({ disabled: false });
	expect(values()).toEqual(['apple']);
	await userEvent.click(page.getByRole('button', { name: 'Move all' }));
	await expect.poll(values).toEqual(['apple', 'pear']);
});

/** Gives the control a value as a user does. */
const FILL: Partial<Record<ControlName, () => Promise<void>>> = {
	native: () => userEvent.fill(controlOf('native'), 'a'),
	Input: () => userEvent.fill(controlOf('Input'), 'a'),
	TextArea: () => userEvent.fill(controlOf('TextArea'), 'a'),
	NumberField: () => userEvent.fill(controlOf('NumberField'), '4'),
	SearchField: () => userEvent.fill(controlOf('SearchField'), 'a'),
	Autocomplete: () => userEvent.fill(controlOf('Autocomplete'), 'a'),
	async Select() {
		await userEvent.click(controlOf('Select'));
		await userEvent.click(page.getByRole('option', { name: 'Pear' }));
	},
	async ComboBox() {
		await userEvent.click(controlOf('ComboBox'));
		await userEvent.keyboard('Pe');
		await userEvent.click(page.getByRole('option', { name: 'Pear' }));
	},
	Checkbox: () => userEvent.click(controlOf('Checkbox')),
	Switch: () => userEvent.click(controlOf('Switch')),
	CheckboxGroup: () => userEvent.click(page.getByRole('checkbox', { name: 'Pear' })),
	RadioGroup: () => userEvent.click(page.getByRole('radio', { name: 'Pear' })),
	async PinInput() {
		await userEvent.click(byId('label'));
		await userEvent.keyboard('1234');
	},
	Rating: () => userEvent.click(page.getByRole('radio').nth(1)),
	async DatePicker() {
		await userEvent.click(byId('label'));
		await userEvent.keyboard('02102026');
	},
	async DateRangePicker() {
		await userEvent.click(byId('label'));
		await userEvent.keyboard('0210202602122026');
	},
	async TimePicker() {
		await userEvent.click(byId('label'));
		await userEvent.keyboard('0230PM');
	},
	TransferList: () => userEvent.click(page.getByRole('button', { name: 'Move all' })),
	TagsInput: () => userEvent.type(controlOf('TagsInput'), 'a{Enter}')
};

describe.each(Object.keys(FILL) as ControlName[])('%s in a form', (control) => {
	// A TransferList has no `required` of its own: only `Form.Root` checks it.
	it.runIf(control !== 'TransferList')(
		'stops a form with no Form.Root while it is empty',
		async () => {
			await render(FieldControlsTest, { control, required: true });
			const field = byId('field');
			const form = document.createElement('form');
			field.replaceWith(form);
			form.append(field);
			await tick();
			expect(form.checkValidity()).toBe(false);
			await FILL[control]!();
			await expect.poll(() => form.checkValidity()).toBe(true);
		}
	);

	it('is required, submits its value, and goes back on a reset', async () => {
		await render(FieldControlsTest, { control, inForm: true, required: true });
		const form = byId('form') as HTMLFormElement;
		const error = () => byId('error').textContent?.trim();
		const values = () =>
			[...new FormData(form)].filter(([, value]) => value !== '' && value !== '0');
		const empty = values();

		await userEvent.click(page.getByRole('button', { name: 'Save' }));
		expect(error()).toBe('This field is required.');
		expect(byId('field').contains(document.activeElement)).toBe(true);

		await FILL[control]!();
		await expect.poll(error).toBe('');
		expect(byId('field').hasAttribute('data-dirty')).toBe(true);
		expect(values().length).toBeGreaterThan(empty.length);
		expect(values()[0][0]).toMatch(/^value/);

		await userEvent.click(page.getByRole('button', { name: 'Reset' }));
		await expect.poll(values).toEqual(empty);
		await expect.poll(() => byId('field').hasAttribute('data-dirty')).toBe(false);
		expect(error()).toBe('');
	});
});
