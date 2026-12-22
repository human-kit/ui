import { hydrate, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, page, userEvent } from 'vitest/browser';
import FormResetTest, { CONTROLS, type ControlName, type Style } from './form-reset-test.svelte';

const FIXTURE = 'src/lib/primitives/form-reset-test.svelte';

let app: Record<string, unknown> | null = null;
let serverPage: HTMLElement | null = null;
afterEach(async () => {
	if (app) await unmount(app);
	app = null;
	serverPage?.remove();
	serverPage = null;
});

const byId = (id: string) => page.getByTestId(id).element() as HTMLElement;
const role = (name: Parameters<typeof page.getByRole>[0], options = {}) =>
	page.getByTestId('control').getByRole(name, options);
const fill = (text: string) => async () => {
	const field = byId('control').querySelector('input:not([type=hidden]), textarea')!;
	await userEvent.fill(field, text);
};

/** Types in the segments of a date or of a time, from the first one. */
const type = (group: string | null, keys: string) => async () => {
	const input = group ? role('group', { name: group }) : page.getByTestId('control');
	await userEvent.click(input.getByRole('spinbutton').first());
	await userEvent.keyboard(keys);
};

type Case = {
	/** The first value, what the form sends for it, and what a user does to change it. */
	first: unknown;
	sent: string[];
	change: () => Promise<unknown>;
};

const CASES: Record<ControlName, Case> = {
	Input: { first: 'first', sent: ['first'], change: fill('other') },
	TextArea: { first: 'first', sent: ['first'], change: fill('other') },
	NumberField: { first: 12, sent: ['12'], change: fill('40') },
	SearchField: { first: 'first', sent: ['first'], change: fill('other') },
	Select: {
		first: 'apple',
		sent: ['apple'],
		async change() {
			await userEvent.click(role('combobox'));
			await userEvent.click(page.getByRole('option', { name: 'Pear' }));
		}
	},
	SelectMultiple: {
		first: ['apple'],
		sent: ['apple'],
		async change() {
			await userEvent.click(role('combobox'));
			await userEvent.click(page.getByRole('option', { name: 'Pear' }));
			await userEvent.keyboard('{Escape}');
		}
	},
	ComboBox: {
		first: 'apple',
		sent: ['Apple'],
		async change() {
			await userEvent.fill(role('combobox'), 'Pe');
			await userEvent.click(page.getByRole('option', { name: 'Pear' }));
		}
	},
	ComboBoxMultiple: {
		first: ['apple'],
		sent: [''],
		async change() {
			await userEvent.fill(role('combobox'), 'Pe');
			await userEvent.click(page.getByRole('option', { name: 'Pear' }));
			await userEvent.keyboard('{Escape}');
		}
	},
	Autocomplete: {
		first: { text: '', keys: ['apple'] },
		sent: [''],
		async change() {
			await fill('Pe')();
			await userEvent.click(role('option', { name: 'Pear' }));
		}
	},
	Checkbox: { first: true, sent: ['on'], change: () => userEvent.click(role('checkbox')) },
	Switch: { first: true, sent: ['on'], change: () => userEvent.click(role('switch')) },
	CheckboxGroup: {
		first: ['apple'],
		sent: ['apple'],
		async change() {
			await userEvent.click(role('checkbox', { name: 'Apple' }));
			await userEvent.click(role('checkbox', { name: 'Pear' }));
		}
	},
	RadioGroup: {
		first: 'apple',
		sent: ['apple'],
		change: () => userEvent.click(role('radio', { name: 'Pear' }))
	},
	Slider: {
		first: 30,
		sent: ['30'],
		async change() {
			await userEvent.click(page.getByTestId('control'), { position: { x: 160, y: 10 } });
		}
	},
	SliderRange: {
		first: [30, 60],
		sent: ['30', '60'],
		async change() {
			await userEvent.click(page.getByTestId('control'), { position: { x: 180, y: 10 } });
		}
	},
	PinInput: {
		first: '12',
		sent: ['12'],
		async change() {
			await userEvent.click(byId('control').querySelectorAll('input')[2]);
			await userEvent.keyboard('34');
		}
	},
	Rating: { first: 1, sent: ['1'], change: () => userEvent.click(role('radio').nth(2)) },
	ColorPicker: {
		first: '#ff0000',
		sent: ['#ff0000'],
		async change() {
			await fill('#00ff00')();
			await userEvent.keyboard('{Enter}');
		}
	},
	DatePicker: { first: '2026-02-10', sent: ['2026-02-10'], change: type(null, '03152027') },
	DateRangePicker: {
		first: { start: '2026-02-10', end: '2026-02-12' },
		sent: ['2026-02-10', '2026-02-12'],
		change: type('end', '03152027')
	},
	TimePicker: { first: '09:30', sent: ['09:30'], change: type(null, '1145PM') },
	TransferList: {
		first: ['apple'],
		sent: ['apple'],
		change: () => userEvent.click(role('button', { name: 'Move all' }))
	},
	Mention: { first: 'Hi @[Ana](1)', sent: ['Hi @[Ana](1)'], change: fill('other') }
};

/** The empty value, for the controls that do not answer an undefined one with it at the start. */
const EMPTY: Partial<Record<ControlName, unknown>> = {
	ComboBoxMultiple: [],
	Autocomplete: { text: '', keys: [] },
	CheckboxGroup: [],
	TransferList: [],
	Mention: ''
};

const ATTRIBUTES = [
	'aria-checked',
	'aria-selected',
	'aria-valuenow',
	'aria-valuetext',
	'aria-invalid',
	'data-state',
	'data-placeholder',
	'data-empty'
];

/** What the user sees, what a screen reader hears, what the form sends, and the bound variable. */
function read() {
	const control = byId('control');
	return {
		text: control.innerText,
		native: [...control.querySelectorAll<HTMLInputElement>('input, textarea, select')].map(
			(field) => [field.value, field.checked]
		),
		aria: [...control.querySelectorAll('*')].map((element) =>
			ATTRIBUTES.map((name) => element.getAttribute(name))
		),
		sent: [...new FormData(byId('form') as HTMLFormElement).values()],
		bound: byId('bound').textContent
	};
}

/** The reset ends in a task after the event. */
async function settle() {
	await new Promise((resolve) => setTimeout(resolve, 30));
	await tick();
}

const STYLES: Style[] = ['default', 'bind'];
const TABLE = CONTROLS.flatMap((control) => STYLES.map((style) => [control, style] as const));

describe('the reset of a form', () => {
	describe.each(TABLE)('%s, %s', (control, style) => {
		const { first, sent, change } = CASES[control];

		it('puts the first value back everywhere', async () => {
			render(FormResetTest, { control, style, first });
			await settle();
			const before = read();
			expect(before.sent).toEqual(sent);

			await change();
			await settle();
			const changed = read();
			expect(changed).not.toEqual(before);
			if (style === 'bind') expect(changed.bound).not.toBe(before.bound);

			await userEvent.click(page.getByRole('button', { name: 'Reset' }));
			await settle();
			expect(read()).toEqual(before);

			// The control works after it, and resets a second time.
			await change();
			await settle();
			expect(read().sent).toEqual(changed.sent);
			await userEvent.click(page.getByRole('button', { name: 'Reset' }));
			await settle();
			expect(read()).toEqual(before);
		});

		it('changes nothing when a handler stops it', async () => {
			const onreset = (event: Event) => event.preventDefault();
			render(FormResetTest, { control, style, first, onreset });
			await change();
			await settle();
			const changed = read();
			await userEvent.click(page.getByRole('button', { name: 'Reset' }));
			await settle();
			expect(read()).toEqual(changed);
		});
	});

	it.each(CONTROLS)('%s goes back to no value', async (control) => {
		const first = EMPTY[control];
		render(FormResetTest, { control, style: 'bind', first });
		await settle();
		const before = read();
		await CASES[control].change();
		await settle();
		expect(read()).not.toEqual(before);
		await userEvent.click(page.getByRole('button', { name: 'Reset' }));
		await settle();
		expect(read()).toEqual(before);
	});

	it('sends the option of the select after each of many choices', async () => {
		render(FormResetTest, { control: 'Select', style: 'bind', first: 'apple' });
		for (const name of ['Pear', 'Apple', 'Pear', 'Apple']) {
			await userEvent.click(role('combobox'));
			await userEvent.click(page.getByRole('option', { name }));
			await settle();
			expect(read().sent).toEqual([name.toLowerCase()]);
		}
	});

	it('follows a call to the method of the form', async () => {
		render(FormResetTest, { control: 'NumberField', style: 'bind', first: 12 });
		await settle();
		const before = read();
		await CASES.NumberField.change();
		(byId('form') as HTMLFormElement).reset();
		await settle();
		expect(read()).toEqual(before);
	});

	it.each(['Input', 'NumberField', 'Checkbox'] as const)(
		'%s keeps in step with a handler that writes the first value itself',
		async (control) => {
			const { first, change } = CASES[control];
			const onreset = (_: Event, set: (value: unknown) => void) => set(first);
			render(FormResetTest, { control, style: 'bind', first, onreset });
			await settle();
			const before = read();
			for (const reset of [
				() => userEvent.click(page.getByRole('button', { name: 'Reset' })),
				() => (byId('form') as HTMLFormElement).reset()
			]) {
				await change();
				await settle();
				expect(read().sent).not.toEqual(before.sent);
				await reset();
				await settle();
				expect(read()).toEqual(before);
			}
		}
	);

	it.each(['RadioGroup', 'PinInput', 'Rating'] as const)(
		'%s goes back outside of the form that it names',
		async (control) => {
			const { first, change } = CASES[control];
			const more = { form: 'form' };
			render(FormResetTest, { control, style: 'default', first, more, outside: true });
			await settle();
			const before = read();
			expect(before.sent).toEqual(CASES[control].sent);
			await change();
			await settle();
			expect(read().sent).not.toEqual(before.sent);
			await userEvent.click(page.getByRole('button', { name: 'Reset' }));
			await settle();
			expect(read()).toEqual(before);
		}
	);

	it.each([
		['DatePicker', type(null, '03')],
		['DateRangePicker', type('end', '03')],
		['TimePicker', type(null, '11')]
	] as const)('%s drops a value that is not complete', async (control, change) => {
		render(FormResetTest, { control, style: 'default' });
		await settle();
		const before = read();
		await change();
		await settle();
		expect(read().text).not.toBe(before.text);
		await userEvent.click(page.getByRole('button', { name: 'Reset' }));
		await settle();
		expect(read()).toEqual(before);
	});

	it.each(['CheckboxGroup', 'RadioGroup', 'Input', 'TimePicker'] as const)(
		'%s goes back when it is disabled',
		async (control) => {
			const { first, change } = CASES[control];
			const screen = render(FormResetTest, { control, style: 'bind', first });
			await settle();
			const before = read();
			await change();
			await screen.rerender({ disabled: true });
			await userEvent.click(page.getByRole('button', { name: 'Reset' }));
			await settle();
			await screen.rerender({ disabled: false });
			await settle();
			expect(read()).toEqual(before);
		}
	);

	it('reports the first value one time', async () => {
		const onChange = vi.fn();
		const { first, change } = CASES.CheckboxGroup;
		render(FormResetTest, {
			control: 'CheckboxGroup',
			style: 'default',
			first,
			more: { onChange }
		});
		await change();
		onChange.mockClear();
		await userEvent.click(page.getByRole('button', { name: 'Reset' }));
		await settle();
		expect(onChange.mock.calls).toEqual([[['apple']]]);
		await userEvent.click(page.getByRole('button', { name: 'Reset' }));
		await settle();
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it('leaves the other fields of the form to the browser', async () => {
		render(FormResetTest, { control: 'Input', style: 'default', first: 'first' });
		const native = document.createElement('input');
		native.defaultValue = 'mine';
		native.setAttribute('aria-label', 'Native');
		byId('form').prepend(native);
		await userEvent.fill(native, 'other');
		await userEvent.click(page.getByRole('button', { name: 'Reset' }));
		await settle();
		expect(native.value).toBe('mine');
		expect(native.defaultValue).toBe('mine');
	});

	it('works in a shadow root', async () => {
		const host = document.createElement('div');
		document.body.append(host);
		const target = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
		app = mount(FormResetTest, {
			target,
			props: { control: 'Input', style: 'bind', first: 'first' }
		});
		await settle();
		const input = target.querySelector('input')!;
		await userEvent.fill(input, 'other');
		await userEvent.click(target.querySelector('button')!);
		await settle();
		expect(input.value).toBe('first');
		expect(target.querySelector('output')!.textContent).toBe('"first"');
		host.remove();
	});

	// The first render on the server compiles all of the controls.
	it.each(TABLE)(
		'%s, %s, goes back after hydration',
		{ timeout: 60_000 },
		async (control, style) => {
			const { first, change } = CASES[control];
			const target = (serverPage = document.createElement('div'));
			target.innerHTML = await commands.renderOnServer(FIXTURE, { control, style, first });
			document.body.append(target);
			// The server sends the first value too, for a page with no script.
			expect(read().sent).toEqual(CASES[control].sent);
			const warn = vi.spyOn(console, 'warn');
			app = hydrate(FormResetTest, { target, props: { control, style, first } });
			await settle();
			const mismatches = warn.mock.calls.filter(([message]) => /hydrat/.test(String(message)));
			warn.mockRestore();
			expect(mismatches).toEqual([]);
			const before = read();
			expect(before.sent).toEqual(CASES[control].sent);
			await change();
			await settle();
			expect(read()).not.toEqual(before);
			await userEvent.click(page.getByRole('button', { name: 'Reset' }));
			await settle();
			expect(read()).toEqual(before);
		}
	);
});
