import type { ComponentProps } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import type { TestStep } from '../root/stepper-test.svelte';
import Fixture from '../root/stepper-test.svelte';

const next = () => document.querySelector<HTMLButtonElement>('[data-stepper-next]')!;
const position = () => page.getByTestId('state').element().textContent!.trim().split(/\s/)[0];
const error = () => page.getByTestId('error').element().textContent;
const planPanel = () => document.querySelector('[name="plan"]')!.closest('[data-stepper-content]');

describe('Stepper.Next', () => {
	it('has a different text in the last step, and is not a submit button', async () => {
		await render(Fixture, { props: { value: 'plan' } });
		expect(next().type).toBe('button');
		expect(next().textContent!.trim()).toBe('Next');
		await page.getByRole('button', { name: 'Next' }).click();
		expect(next().textContent!.trim()).toBe('Finish');
		expect(next().getAttribute('data-last')).toBe('true');
	});
});

describe('Stepper.Next with a field that is not correct', () => {
	it('gives the focus to the field, also when the application cancels the bubble', async () => {
		await render(Fixture, {
			props: { steps: [{ value: 'account', field: true }, { value: 'plan' }] }
		});
		const field = document.querySelector<HTMLInputElement>('[name="account"]')!;
		const oninvalid = vi.fn((event: Event) => event.preventDefault());
		field.addEventListener('invalid', oninvalid);
		await userEvent.click(next());
		expect(oninvalid).toHaveBeenCalledOnce();
		expect(position()).toBe('1/2');
		await expect.poll(() => document.activeElement).toBe(field);
	});
});

describe('Stepper.Next with a double click', () => {
	/** The button stays under the pointer when the height of a step is different. */
	async function renderPinned(options: { props: ComponentProps<typeof Fixture> }) {
		await render(Fixture, options);
		next().style.cssText = 'position:fixed;top:0;left:0';
	}
	const withField = (plan: Partial<TestStep>): TestStep[] => [
		{ value: 'account' },
		{ value: 'plan', ...plan },
		{ value: 'review' }
	];

	it('does not check the step that the first click opened', async () => {
		await renderPinned({ props: { steps: withField({ field: true }) } });
		await userEvent.dblClick(next());
		await expect.poll(position).toBe('2/3');
		expect(error()).toBe('');
		expect(document.querySelector('[data-stepper-item][data-invalid]')).toBeNull();
		// The second press took the focus from the panel.
		await expect.poll(() => document.activeElement).toBe(planPanel());
		await userEvent.click(next());
		await expect.poll(error).not.toBe('');
		expect(position()).toBe('2/3');
	});

	it('does not start the `validate` of the step that the first click opened', async () => {
		const validate = vi.fn(() => 'Select a plan');
		await renderPinned({ props: { steps: withField({ validate }) } });
		await userEvent.dblClick(next());
		await expect.poll(position).toBe('2/3');
		expect(validate).not.toHaveBeenCalled();
		await userEvent.click(next());
		await expect.poll(error).toBe('Select a plan');
	});

	it('does not complete the last step when the first click opened it', async () => {
		const onComplete = vi.fn();
		const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
		await renderPinned({ props: { value: 'plan', inForm: true, root: { onComplete }, onsubmit } });
		await userEvent.dblClick(next());
		await expect.poll(position).toBe('3/3');
		expect(onComplete).not.toHaveBeenCalled();
		await userEvent.dblClick(next());
		expect(onComplete).toHaveBeenCalled();
		expect(onsubmit).toHaveBeenCalled();
	});

	it('keeps the message of a step that was open before', async () => {
		await renderPinned({ props: { value: 'plan', steps: withField({ field: true }) } });
		await userEvent.dblClick(next());
		await expect.poll(error).not.toBe('');
		expect(position()).toBe('2/3');
	});

	it('goes on with each quick click when the steps have nothing to check', async () => {
		const steps = [1, 2, 3, 4, 5].map((value) => ({ value }));
		await renderPinned({ props: { steps } });
		await userEvent.tripleClick(next());
		await expect.poll(position).toBe('4/5');
	});

	it('checks each step with the keyboard', async () => {
		const steps = withField({ field: true });
		await renderPinned({ props: { steps, root: { focusTarget: 'none' } } });
		await userEvent.click(next());
		await expect.poll(position).toBe('2/3');
		await userEvent.keyboard('{Enter}{Enter}');
		await expect.poll(error).not.toBe('');
	});
});
