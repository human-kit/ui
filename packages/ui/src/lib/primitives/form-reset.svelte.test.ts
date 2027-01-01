import { hydrate, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, page, userEvent } from 'vitest/browser';
import { CONTROLS } from '../test-utils/form-controls.js';
import { byId, CASES, EMPTY, read, role, settle, type } from '../test-utils/form-reset-cases.js';
import FormResetTest, { type Style } from './form-reset-test.svelte';

const FIXTURE = 'src/lib/primitives/form-reset-test.svelte';

let app: Record<string, unknown> | null = null;
let serverPage: HTMLElement | null = null;
afterEach(async () => {
	if (app) await unmount(app);
	app = null;
	serverPage?.remove();
	serverPage = null;
});

const STYLES: Style[] = ['default', 'bind'];
const TABLE = CONTROLS.flatMap((control) => STYLES.map((style) => [control, style] as const));

describe('the reset of a form', () => {
	describe.each(TABLE)('%s, %s', (control, style) => {
		const { first, sent, change } = CASES[control];

		it('puts the first value back everywhere', async () => {
			await render(FormResetTest, { control, style, first });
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
			await render(FormResetTest, { control, style, first, onreset });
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
		await render(FormResetTest, { control, style: 'bind', first });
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
		await render(FormResetTest, { control: 'Select', style: 'bind', first: 'apple' });
		for (const name of ['Pear', 'Apple', 'Pear', 'Apple']) {
			await userEvent.click(role('combobox'));
			await userEvent.click(page.getByRole('option', { name }));
			await settle();
			expect(read().sent).toEqual([name.toLowerCase()]);
		}
	});

	// Code reads the values in the line after the call, as it can with a native field.
	it.each(TABLE)('%s, %s, is at its first value when `reset()` returns', async (control, style) => {
		const { first, change } = CASES[control];
		await render(FormResetTest, { control, style, first });
		await settle();
		const before = read();
		await change();
		await settle();
		const form = byId('form') as HTMLFormElement;
		form.reset();
		const { sent, native } = read();
		expect({ sent, native }).toEqual({ sent: before.sent, native: before.native });
		await tick();
		expect(read()).toEqual(before);
		await settle();
		expect(read()).toEqual(before);
	});

	const defaults = () =>
		Array.from(
			byId('control').querySelectorAll<HTMLInputElement>('input:not([type=hidden]), textarea'),
			(field) => [field.defaultValue, field.defaultChecked]
		);

	it.each(TABLE)('%s, %s, keeps the native defaults after two resets', async (control, style) => {
		const { first, change } = CASES[control];
		await render(FormResetTest, { control, style, first });
		await settle();
		const before = read();
		const native = defaults();
		const form = byId('form') as HTMLFormElement;
		for (let round = 0; round < 2; round++) {
			await change();
			await settle();
			form.reset();
			form.reset();
			await settle();
			expect(read()).toEqual(before);
			expect(defaults()).toEqual(native);
		}
	});

	it.each(['Input', 'Checkbox', 'PinInput'] as const)(
		'%s goes back after a reset that a handler stopped, in the same task',
		async (control) => {
			const { first, change } = CASES[control];
			let stop = true;
			const onreset = (event: Event) => stop && event.preventDefault();
			await render(FormResetTest, { control, style: 'bind', first, onreset });
			await settle();
			const before = read();
			const native = defaults();
			await change();
			await settle();
			const changed = read();
			const form = byId('form') as HTMLFormElement;
			form.reset();
			expect(read()).toEqual(changed);
			stop = false;
			form.reset();
			await settle();
			expect(read()).toEqual(before);
			expect(defaults()).toEqual(native);
		}
	);

	// The event does not get to the listener that puts the controls back, so they go back in the next
	// task. The line after `reset()` still reads the values from before the reset.
	it.each(
		(['Input', 'Checkbox', 'PinInput', 'Select'] as const).flatMap((control) =>
			(['stopPropagation', 'stopImmediatePropagation'] as const).map((stop) => ({ control, stop }))
		)
	)('$control goes back one task later when a handler calls $stop', async ({ control, stop }) => {
		const { first, change } = CASES[control];
		const onreset = (event: Event) => event[stop]();
		await render(FormResetTest, { control, style: 'bind', first, onreset });
		await settle();
		const before = read();
		const native = defaults();
		await change();
		await settle();
		const changed = read();

		(byId('form') as HTMLFormElement).reset();
		expect(read().sent).toEqual(changed.sent);
		await settle();
		expect(read()).toEqual(before);
		expect(defaults()).toEqual(native);

		await change();
		await settle();
		await userEvent.click(page.getByRole('button', { name: 'Reset' }));
		await settle();
		expect(read()).toEqual(before);
	});

	it.each(['Input', 'Checkbox', 'PinInput', 'Select'] as const)(
		'%s goes back when a handler takes the form out of the page',
		async (control) => {
			const { first, sent, change } = CASES[control];
			const onreset = (event: Event) => (event.target as HTMLFormElement).remove();
			await render(FormResetTest, { control, style: 'bind', first, onreset });
			await settle();
			const native = defaults();
			await change();
			await settle();
			const form = byId('form') as HTMLFormElement;
			const parent = form.parentElement!;
			form.reset();
			expect(form.isConnected).toBe(false);
			expect([...new FormData(form).values()]).toEqual(sent);
			await settle();
			expect([...new FormData(form).values()]).toEqual(sent);
			expect(byId('bound').textContent).toBe(JSON.stringify(first));
			parent.append(form);
			expect(defaults()).toEqual(native);
		}
	);

	it('lets a handler destroy the form', async () => {
		const target = (serverPage = document.createElement('div'));
		document.body.append(target);
		const { first, change } = CASES.PinInput;
		const onreset = () => {
			void unmount(app!);
			app = null;
		};
		app = mount(FormResetTest, {
			target,
			props: { control: 'PinInput', style: 'bind', first, onreset }
		});
		await settle();
		await change();
		await settle();
		(byId('form') as HTMLFormElement).reset();
		await settle();
		expect(target.querySelector('form')).toBeNull();
	});

	describe('in an effect', () => {
		const form = () => byId('form') as HTMLFormElement;
		let stop = () => {};
		afterEach(() => stop());

		/** Changes a NumberField, then runs `effect`, which has to reset the form one time. */
		async function run(effect: () => void, onChange?: (value: unknown) => void) {
			const { first, change } = CASES.NumberField;
			await render(FormResetTest, {
				control: 'NumberField',
				style: 'default',
				first,
				more: { onChange }
			});
			await settle();
			const before = read();
			await change();
			await settle();
			stop = $effect.root(() => {
				$effect(effect);
			});
			await settle();
			expect(read()).toEqual(before);
		}

		it('has the values when `reset()` returns, and does not run again after a change', async () => {
			let sent: unknown[] = [];
			const effect = vi.fn(() => {
				form().reset();
				sent = [...new FormData(form()).values()];
			});
			await run(effect);
			expect(sent).toEqual(CASES.NumberField.sent);
			await CASES.NumberField.change();
			await settle();
			expect(effect).toHaveBeenCalledTimes(1);
			expect(read().sent).not.toEqual(CASES.NumberField.sent);
		});

		it.each(['before', 'after'])('can write the state that it reads %s the reset', async (when) => {
			let done = $state(false);
			const seen: boolean[] = [];
			await run(() => {
				seen.push(done);
				if (done) return;
				if (when === 'before') done = true;
				form().reset();
				done = true;
			});
			expect(seen).toEqual([false, true]);
		});

		it('can read the value that the reset changes', async () => {
			let value = $state<unknown>('none');
			const seen: unknown[] = [];
			await run(
				() => {
					seen.push(value);
					form().reset();
				},
				(next) => (value = next)
			);
			// The change before the effect, and then the first value.
			expect(seen).toEqual([40, CASES.NumberField.first]);
		});
	});

	it.each(['Input', 'NumberField', 'Checkbox'] as const)(
		'%s keeps in step with a handler that writes the first value itself',
		async (control) => {
			const { first, change } = CASES[control];
			const onreset = (_: Event, set: (value: unknown) => void) => set(first);
			await render(FormResetTest, { control, style: 'bind', first, onreset });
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
			await render(FormResetTest, { control, style: 'default', first, more, outside: true });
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
		await render(FormResetTest, { control, style: 'default' });
		await settle();
		const before = read();
		await change();
		await settle();
		expect(read().text).not.toBe(before.text);
		await userEvent.click(page.getByRole('button', { name: 'Reset' }));
		await settle();
		expect(read()).toEqual(before);
	});

	// The page owns a time outside the limits: it is shown and invalid, and its binding keeps it.
	it.each(STYLES.flatMap((style) => ['1145AM', '1145PM'].map((typed) => [style, typed] as const)))(
		'TimePicker, %s, goes back from %s to a first time outside the limits',
		async (style, typed) => {
			const onChange = vi.fn();
			const more = { minValue: '10:00', maxValue: '18:00', onChange };
			await render(FormResetTest, { control: 'TimePicker', style, first: '20:15', more });
			await settle();
			const before = read();
			expect(before.text).toMatch(/0?8\s*:\s*15/);
			if (style === 'bind') expect(before.bound).toBe('"20:15"');
			await type(null, typed)();
			await settle();
			expect(read().text).not.toBe(before.text);

			(byId('form') as HTMLFormElement).reset();
			await tick();
			expect(read()).toEqual(before);
			await settle();
			expect(read()).toEqual(before);
			expect(onChange).toHaveBeenLastCalledWith('20:15');

			onChange.mockClear();
			(byId('form') as HTMLFormElement).reset();
			await settle();
			expect(read()).toEqual(before);
			expect(onChange).not.toHaveBeenCalled();
		}
	);

	it.each(['CheckboxGroup', 'RadioGroup', 'Input', 'TimePicker'] as const)(
		'%s goes back when it is disabled',
		async (control) => {
			const { first, change } = CASES[control];
			const screen = await render(FormResetTest, { control, style: 'bind', first });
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
		await render(FormResetTest, {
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
		await render(FormResetTest, { control: 'Input', style: 'default', first: 'first' });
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
