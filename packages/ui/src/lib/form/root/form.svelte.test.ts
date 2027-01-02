import { flushSync, hydrate, tick, unmount } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, page, userEvent } from 'vitest/browser';
import type { FormEnhance, FormRootProps, StandardSchema } from '../index.js';
import { axeViolations } from '../../test-utils/axe.js';
import FormRowsTest from './form-rows-test.svelte';
import FormTest from './form-test.svelte';

type Issue = { message: string; path?: (string | number)[] };
/** A Standard Schema validator from a function that returns the issues. */
const schemaOf = (
	check: (value: Record<string, never>) => Issue[] | Promise<Issue[]>
): StandardSchema<Record<string, unknown>> => ({
	'~standard': {
		version: 1,
		vendor: 'test',
		validate(value) {
			const answer = (issues: Issue[]) =>
				issues.length ? { issues } : { value: { ...(value as object), parsed: true } };
			const result = check(value as Record<string, never>);
			return result instanceof Promise ? result.then(answer) : answer(result);
		}
	}
});

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const text = (id: string) => element(id).textContent?.trim() ?? '';
const input = (id: string) => element(id).querySelector('input')!;
const form = () => element('form') as HTMLFormElement;
const press = (name: string) => userEvent.click(page.getByRole('button', { name, exact: true }));

type Props = Omit<FormRootProps, 'children'> & Record<string, unknown>;
async function setup(props: Props = {}) {
	const onSubmit = vi.fn();
	const screen = await render(FormTest, { onSubmit, ...props } as never);
	return { onSubmit, screen };
}

async function fill() {
	await userEvent.fill(input('email'), 'ada@example.com');
	await userEvent.click(element('plan-trigger'));
	await userEvent.click(page.getByRole('option', { name: 'Team' }));
	await userEvent.click(page.getByRole('checkbox').first());
}

describe('Form, submit', () => {
	it('shows an error in each field, and moves the focus to the first one', async () => {
		const { onSubmit, screen } = await setup();
		expect(text('email-error')).toBe('');
		await press('Save');
		expect(onSubmit).not.toHaveBeenCalled();
		expect(text('email-error')).toBe('This field is required.');
		expect(text('plan-error')).toBe('This field is required.');
		expect(text('seats-error')).toBe('');
		expect(text('terms-error')).toBe('Accept the terms');
		expect(document.activeElement).toBe(input('email'));
		expect(await axeViolations(screen.container)).toBe('');
	});

	it('does not let the other submit handlers run with an error', async () => {
		const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
		await setup({ onsubmit, onSubmit: undefined });
		await press('Save');
		expect(onsubmit).not.toHaveBeenCalled();
		await fill();
		await press('Save');
		expect(onsubmit).toHaveBeenCalledOnce();
	});

	it('gives the values when they are valid', async () => {
		const { onSubmit } = await setup();
		await fill();
		await userEvent.fill(input('seats'), '4');
		await press('Save');
		expect(onSubmit).toHaveBeenCalledOnce();
		const { values, formData, submitter } = onSubmit.mock.calls[0][0];
		expect(values).toMatchObject({
			email: 'ada@example.com',
			plan: 'team',
			seats: '4',
			terms: 'on',
			intent: 'save'
		});
		expect(formData.get('plan')).toBe('team');
		expect(submitter.value).toBe('save');
	});

	it('goes to the next field with an error when the first one is good', async () => {
		await setup();
		await userEvent.fill(input('email'), 'ada@example.com');
		await userEvent.keyboard('{Enter}');
		expect(document.activeElement).toBe(element('plan-trigger'));
		expect(document.activeElement?.getAttribute('aria-expanded')).toBe('false');
	});

	it('gives the message of the constraint in the language of the page', async () => {
		await setup({ locale: 'es' });
		await userEvent.fill(input('email'), 'ada');
		await userEvent.fill(input('seats'), '1');
		await press('Save');
		expect(text('email-error')).toBe('Escribe un correo electrónico válido.');
		expect(text('plan-error')).toBe('Este campo es obligatorio.');
		expect(text('seats-error')).toBe('El valor debe ser mayor o igual que 2.');
	});

	it('skips the validation for a formnovalidate button', async () => {
		const { onSubmit } = await setup();
		await press('Draft');
		expect(onSubmit).toHaveBeenCalledOnce();
		expect(text('email-error')).toBe('');
	});

	it('asks for no value in a disabled fieldset', async () => {
		const schema = schemaOf((value) =>
			'colors' in value ? [] : [{ message: 'Choose one', path: ['colors'] }]
		);
		const { onSubmit } = await setup({ fieldsetDisabled: true, schema });
		await fill();
		await press('Save');
		expect(text('colors-error')).toBe('');
		expect(onSubmit).toHaveBeenCalledOnce();
	});

	it('lets the browser show the error of a control in no field', async () => {
		const { onSubmit } = await setup({ outside: true });
		await fill();
		await press('Save');
		expect(onSubmit).not.toHaveBeenCalled();
		expect((document.activeElement as HTMLInputElement).name).toBe('outside');
	});
});

describe('Form, when it validates', () => {
	it('validates on each change after the first error', async () => {
		await setup();
		await press('Save');
		await userEvent.type(input('email'), 'ada');
		expect(text('email-error')).toBe('Enter a valid email address.');
		await userEvent.type(input('email'), '@example.com');
		expect(text('email-error')).toBe('');
		expect(element('email').hasAttribute('data-invalid')).toBe(false);
		// A control with no native event.
		await userEvent.click(element('plan-trigger'));
		await userEvent.click(page.getByRole('option', { name: 'Team' }));
		await expect.poll(() => text('plan-error')).toBe('');
		expect(text('terms-error')).toBe('Accept the terms');
	});

	it('validates when the user leaves a field that changed', async () => {
		await setup({ validateOn: 'blur' });
		input('email').focus();
		await userEvent.tab();
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(text('email-error')).toBe('');
		await userEvent.type(input('email'), 'ada');
		expect(text('email-error')).toBe('');
		await userEvent.tab();
		await expect.poll(() => text('email-error')).toBe('Enter a valid email address.');
		expect(text('plan-error')).toBe('');
	});

	it('keeps the click of a button that takes the focus from a field with an error', async () => {
		const clicked = vi.fn();
		await setup({ validateOn: 'blur', onreset: (event: Event) => event.preventDefault() });
		await userEvent.type(input('email'), 'ada');
		const reset = page.getByRole('button', { name: 'Reset' }).element() as HTMLElement;
		reset.addEventListener('click', clicked);
		reset.addEventListener('pointerup', () => expect(text('email-error')).toBe(''));
		await userEvent.click(reset);
		expect(clicked).toHaveBeenCalledOnce();
		await expect.poll(() => text('email-error')).toBe('Enter a valid email address.');
	});

	it('validates on each change from the start', async () => {
		await setup({ validateOn: 'change' });
		await userEvent.type(input('email'), 'a');
		expect(text('email-error')).toBe('Enter a valid email address.');
		expect(text('plan-error')).toBe('');
	});
});

describe('Form, schema', () => {
	it('shows each issue in the nearest field, and the others in Form.Error', async () => {
		const schema = schemaOf(() => [
			{ message: 'Taken', path: ['email'] },
			{ message: 'No such SKU', path: ['items', 1, 'sku'] },
			{ message: 'Too deep', path: ['plan', 'price', 'value'] },
			{ message: 'No stock', path: ['warehouse'] },
			{ message: 'Closed' }
		]);
		await setup({ schema, rows: ['a', 'b'] });
		await fill();
		await press('Save');
		expect(text('email-error')).toBe('Taken');
		expect(text('plan-error')).toBe('Too deep');
		expect(text('row-a-error')).toBe('');
		expect(text('row-b-error')).toBe('No such SKU');
		expect(text('form-error')).toBe('No stock');
	});

	it('gives the output of the schema to onSubmit', async () => {
		const { onSubmit } = await setup({ schema: schemaOf(() => []) });
		await fill();
		await press('Save');
		expect(onSubmit.mock.calls[0][0].values.parsed).toBe(true);
	});

	it('validates the typed values of the consumer', async () => {
		const seen: unknown[] = [];
		const schema = schemaOf((value) => (seen.push(value), []));
		await setup({ schema, values: { seats: 3 } });
		await fill();
		await press('Save');
		expect(seen).toEqual([{ seats: 3 }]);
	});

	it('waits for an asynchronous schema, then submits one time with the same button', async () => {
		let release!: (issues: Issue[]) => void;
		const schema = schemaOf(() => new Promise((resolve) => (release = resolve)));
		const { onSubmit } = await setup({ schema });
		await fill();
		await press('Save');
		expect(text('state')).toBe('validating');
		expect(form().hasAttribute('data-validating')).toBe(true);
		await press('Save');
		release([]);
		await expect.poll(() => onSubmit.mock.calls.length).toBe(1);
		expect(onSubmit.mock.calls[0][0].submitter.value).toBe('save');
		expect(text('state')).toBe('idle');
	});

	it('validates again a value that changed during an asynchronous validation', async () => {
		const releases: ((issues: Issue[]) => void)[] = [];
		const schema = schemaOf(() => new Promise((resolve) => releases.push(resolve)));
		const { onSubmit } = await setup({ schema, revalidateOn: 'submit' });
		await fill();
		await press('Save');
		await userEvent.type(input('email'), 'x');
		releases[0]([]);
		await expect.poll(() => releases.length).toBe(2);
		expect(onSubmit).not.toHaveBeenCalled();
		releases[1]([]);
		await expect.poll(() => onSubmit.mock.calls.length).toBe(1);
		expect(onSubmit.mock.calls[0][0].values.email).toBe('ada@example.comx');
	});
});

describe('Form, validate function of a field', () => {
	it('drops the answer for an old value', async () => {
		const calls: { value: unknown; signal: AbortSignal; answer: (text: string | null) => void }[] =
			[];
		const validateEmail = (value: unknown, signal: AbortSignal) =>
			new Promise<string | null>((answer) => calls.push({ value, signal, answer }));
		await setup({ validateEmail, validateOn: 'change' });
		await userEvent.fill(input('email'), 'a@b.co');
		await userEvent.fill(input('email'), 'c@d.co');
		expect(calls.map((call) => call.value)).toEqual(['a@b.co', 'c@d.co']);
		expect(calls[0].signal.aborted).toBe(true);
		calls[1].answer('Second');
		await expect.poll(() => text('email-error')).toBe('Second');
		calls[0].answer('First');
		await tick();
		expect(text('email-error')).toBe('Second');
	});
});

describe('Form, errors of a server', () => {
	it('shows them, moves the focus after a submit, and removes one when its value changes', async () => {
		const { screen } = await setup({
			onSubmit: async () => ({ email: 'Taken', '': 'Try later', 'items[0].sku': ['Gone', 'Bad'] }),
			rows: ['a']
		});
		await fill();
		await press('Save');
		await expect.poll(() => text('email-error')).toBe('Taken');
		expect(text('row-a-error')).toBe('Gone');
		expect(text('form-error')).toBe('Try later');
		await expect.poll(() => document.activeElement).toBe(input('email'));
		await userEvent.type(input('email'), 'm');
		expect(text('email-error')).toBe('');
		expect(text('row-a-error')).toBe('Gone');
		expect(await axeViolations(screen.container)).toBe('');
	});

	it('follows the errors prop', async () => {
		const { screen } = await setup({ errors: { email: 'Taken' } });
		expect(text('email-error')).toBe('Taken');
		// No submit: the focus stays.
		expect(document.activeElement).toBe(document.body);
		await screen.rerender({ errors: { plan: 'Sold out' } });
		expect(text('email-error')).toBe('');
		expect(text('plan-error')).toBe('Sold out');
		await screen.rerender({ errors: null });
		expect(text('plan-error')).toBe('');
	});

	it('keeps the error with its row when the rows move', async () => {
		const { screen } = await setup({ errors: { 'items[1].sku': 'Gone' }, rows: ['a', 'b', 'c'] });
		expect(text('row-b-error')).toBe('Gone');
		await screen.rerender({ rows: ['b', 'c'] });
		expect(text('row-b-error')).toBe('Gone');
		expect(text('row-c-error')).toBe('');
		expect(input('row-b').name).toBe('items[0].sku');
	});

	it('shows the error that the consumer holds before the others', async () => {
		const { screen } = await setup({ emailError: 'From the app' });
		await press('Save');
		expect(text('email-error')).toBe('From the app');
		await screen.rerender({ emailError: undefined });
		expect(text('email-error')).toBe('This field is required.');
	});
});

describe('Form, submitting', () => {
	it('stays in the submitting state for the promise, and blocks a second submit', async () => {
		let release!: () => void;
		const onSubmit = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
		await setup({ onSubmit });
		await fill();
		await press('Save');
		expect(text('state')).toBe('submitting');
		expect(form().hasAttribute('data-submitting')).toBe(true);
		form().requestSubmit();
		expect(onSubmit).toHaveBeenCalledOnce();
		release();
		await expect.poll(() => text('state')).toBe('idle');
		form().requestSubmit();
		expect(onSubmit).toHaveBeenCalledTimes(2);
	});

	it('follows the enhance action, and shows the errors that come with the answer', async () => {
		let answer!: () => void;
		let updated!: () => void;
		const destroy = vi.fn();
		const enhance: FormEnhance = (node, submit) => {
			node.addEventListener('submit', (event) => {
				event.preventDefault();
				const done = submit();
				answer = () => void done({ update: () => new Promise((resolve) => (updated = resolve)) });
			});
			return { destroy };
		};
		const { screen } = await setup({ enhance, onSubmit: undefined });
		await press('Save');
		expect(answer).toBeUndefined();
		await fill();
		await press('Save');
		expect(text('state')).toBe('submitting');
		answer();
		await screen.rerender({ errors: { email: 'Taken' } });
		updated();
		await expect.poll(() => text('state')).toBe('idle');
		expect(text('email-error')).toBe('Taken');
		expect(document.activeElement).toBe(input('email'));
		await screen.unmount();
		expect(destroy).toHaveBeenCalledOnce();
	});
});

describe('Form, reset', () => {
	it('puts back the values and removes the errors', async () => {
		const { onSubmit } = await setup();
		await fill();
		await userEvent.fill(input('seats'), '1');
		await press('Save');
		expect(onSubmit).not.toHaveBeenCalled();
		expect(text('seats-error')).not.toBe('');
		await press('Reset');
		await new Promise((resolve) => setTimeout(resolve, 20));
		flushSync();
		expect(text('seats-error')).toBe('');
		expect(input('email').value).toBe('');
		expect(input('seats').value).toBe('');
		expect(element('plan-trigger').textContent).toContain('Choose');
		expect(document.querySelectorAll('[data-dirty],[data-touched],[data-invalid]')).toHaveLength(0);
		expect(new FormData(form()).get('terms')).toBeNull();
	});

	it('ends a submit that waits for its validation', async () => {
		const releases: ((issues: Issue[]) => void)[] = [];
		const schema = schemaOf(() => new Promise((resolve) => releases.push(resolve)));
		const { onSubmit } = await setup({ schema });
		await fill();
		await press('Save');
		expect(text('state')).toBe('validating');
		await press('Reset');
		await expect.poll(() => text('state')).toBe('idle');

		await fill();
		await press('Save');
		releases[0]([]);
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(text('state')).toBe('validating');
		expect(onSubmit).not.toHaveBeenCalled();
		releases.at(-1)!([]);
		await expect.poll(() => onSubmit.mock.calls.length).toBe(1);
		expect(onSubmit.mock.calls[0][0].values).toMatchObject({ email: 'ada@example.com' });
	});
});

describe('Form, rows', () => {
	it.each(['button', 'input'])('removes a row that has the focus on its %s', async (part) => {
		const errors: string[] = [];
		const onError = (event: ErrorEvent) => {
			event.preventDefault();
			errors.push(event.message);
		};
		window.addEventListener('error', onError);
		await render(FormRowsTest);
		const row = page.getByTestId('row').first().element();
		const button = page.getByRole('button', { name: 'Remove 0' }).element() as HTMLElement;
		row.querySelector<HTMLElement>(part)!.focus();
		button.click();
		await expect.poll(() => page.getByTestId('row').elements().length).toBe(1);
		await new Promise((resolve) => setTimeout(resolve, 20));
		window.removeEventListener('error', onError);
		expect(errors).toEqual([]);
		expect(page.getByTestId('row').element().hasAttribute('data-touched')).toBe(false);
	});
});

describe('Form hydration', () => {
	it('takes the errors of the server with no warning, and works', { timeout: 30_000 }, async () => {
		const target = document.createElement('div');
		const props = { rows: ['a'], errors: { email: 'Taken', '': 'Try later' } };
		target.innerHTML = await commands.renderOnServer('src/lib/form/root/form-test.svelte', props);
		document.body.append(target);
		expect(text('email-error')).toBe('Taken');
		const warn = vi.spyOn(console, 'warn');
		const app = hydrate(FormTest, { target, props });
		flushSync();
		await tick();
		expect(warn.mock.calls).toEqual([]);
		warn.mockRestore();
		expect(text('email-error')).toBe('Taken');
		expect(text('form-error')).toBe('Try later');
		expect(form().noValidate).toBe(true);
		await userEvent.fill(input('email'), 'ada@example.com');
		expect(text('email-error')).toBe('');
		await unmount(app);
		target.remove();
	});
});
