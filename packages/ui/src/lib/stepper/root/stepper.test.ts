import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { panelOf, statesOf, textOf, triggersOf } from '../../test-utils/stepper.js';
import type { StepperChangeDetails, StepperTextDetails, StepperValue } from './context.svelte.js';
import LeaveFixture from './stepper-leave-test.svelte';
import Orphan from './stepper-orphan-test.svelte';
import Fixture, { type TestStep } from './stepper-test.svelte';

const next = () => page.getByRole('button', { name: /^(Next|Finish)$/ });
const back = () => page.getByRole('button', { name: 'Back' });
const STEPS: TestStep[] = [
	{ value: 'account', title: 'Account' },
	{ value: 'plan', title: 'Plan' },
	{ value: 'review', title: 'Review' }
];
const withFirst = (step: Partial<TestStep>) => [{ ...STEPS[0], ...step }, ...STEPS.slice(1)];

describe('Stepper.Root', () => {
	it('starts at the first step and shows only its panel', async () => {
		const { container } = await render(Fixture, { props: {} });
		expect(panelOf(container)).toBe('Account');
		expect(statesOf(container)).toEqual(['current', 'upcoming', 'upcoming']);
		expect(container.querySelectorAll('[data-stepper-content]')).toHaveLength(1);
		expect(textOf(container, 'state')).toBe('1/3 0% first');
		expect(await axeViolations(container)).toBe('');
	});

	it('starts at the first step that is not disabled', async () => {
		const { container } = await render(Fixture, {
			props: { steps: withFirst({ disabled: true }) }
		});
		expect(panelOf(container)).toBe('Plan');
	});

	it('starts at `defaultValue`, and the steps before it are completed', async () => {
		const { container } = await render(Fixture, { props: { root: { defaultValue: 'review' } } });
		expect(statesOf(container)).toEqual(['completed', 'completed', 'current']);
		expect(textOf(container, 'state')).toBe('3/3 67% last');
	});

	it('goes forward and back, and keeps the panels', async () => {
		const { container } = await render(Fixture, { props: {} });
		await next().click();
		expect(panelOf(container)).toBe('Plan');
		expect(statesOf(container)).toEqual(['completed', 'current', 'upcoming']);
		await back().click();
		expect(panelOf(container)).toBe('Account');
		// The user did the step, thus it stays completed below the current state.
		expect(container.querySelectorAll('[data-stepper-content]')).toHaveLength(2);
		expect(triggersOf(container)[1].disabled).toBe(false);
		expect(triggersOf(container)[2].disabled).toBe(true);
		expect(await axeViolations(container)).toBe('');
	});

	it('calls `onChange` with the cause, and `cancel` stops the change', async () => {
		const seen: [StepperValue, string][] = [];
		let stop = false;
		const onChange = (value: StepperValue, details: StepperChangeDetails) => {
			seen.push([value, details.reason]);
			if (stop) details.cancel();
			expect(details.isCanceled).toBe(stop);
		};
		const { container } = await render(Fixture, { props: { root: { onChange } } });
		await next().click();
		await back().click();
		await userEvent.click(triggersOf(container)[1]);
		stop = true;
		await next().click();
		expect(panelOf(container)).toBe('Plan');
		expect(statesOf(container)).toEqual(['completed', 'current', 'upcoming']);
		stop = false;
		await page.getByRole('button', { name: 'Go to review' }).click();
		await page.getByRole('button', { name: 'Start again' }).click();
		expect(seen).toEqual([
			['plan', 'next'],
			['account', 'previous'],
			['plan', 'trigger'],
			['review', 'next'],
			['review', 'api'],
			['account', 'reset']
		]);
	});

	it('follows a value and completed steps from the outside', async () => {
		const screen = await render(Fixture, { props: { value: 'account' } });
		await screen.rerender({ value: 'review' });
		expect(panelOf(screen.container)).toBe('Review');
		await screen.rerender({ value: 'account', completed: ['account', 'plan'] });
		expect(statesOf(screen.container)).toEqual(['current', 'completed', 'upcoming']);
		expect(triggersOf(screen.container).map((trigger) => trigger.disabled)).toEqual([
			false,
			false,
			false
		]);
	});

	it('completes the last step', async () => {
		const onComplete = vi.fn();
		const { container } = await render(Fixture, {
			props: { root: { defaultValue: 'review', onComplete } }
		});
		await expect.element(next()).toMatchTextContent('Finish');
		await next().click();
		expect(onComplete).toHaveBeenCalledOnce();
		expect(textOf(container, 'state')).toBe('3/3 100% lastcomplete');
		expect(container.querySelector('[data-stepper-root]')!.getAttribute('data-complete')).toBe(
			'true'
		);
		// Nothing is left to do, and the panel stays for the answer of the form.
		expect(statesOf(container)).toEqual(['completed', 'completed', 'completed']);
		expect(panelOf(container)).toBe('Review');
	});

	it('opens the end again when the user goes back', async () => {
		const onComplete = vi.fn();
		const { container } = await render(Fixture, { props: { root: { onComplete } } });
		const root = container.querySelector('[data-stepper-root]')!;
		const lines = () =>
			[...container.querySelectorAll('[data-stepper-separator]')].map((line) =>
				line.getAttribute('data-state')
			);
		for (let step = 0; step < 3; step++) await next().click();
		expect(root.hasAttribute('data-complete')).toBe(true);
		await userEvent.click(triggersOf(container)[1]);
		// Nothing after the current step says that it is done.
		expect(statesOf(container)).toEqual(['completed', 'current', 'upcoming']);
		expect(lines()).toEqual(['completed', 'upcoming', 'upcoming']);
		expect(textOf(container, 'state')).toBe('2/3 33%');
		expect(root.hasAttribute('data-complete')).toBe(false);
		await next().click();
		expect(statesOf(container)).toEqual(['completed', 'completed', 'current']);
		expect(onComplete).toHaveBeenCalledOnce();
		await next().click();
		expect(statesOf(container)).toEqual(['completed', 'completed', 'completed']);
		expect(onComplete).toHaveBeenCalledTimes(2);
	});

	it('does the same when the application changes the value', async () => {
		const screen = await render(Fixture, { props: { value: 'account' } });
		for (let step = 0; step < 3; step++) await next().click();
		expect(textOf(screen.container, 'state')).toContain('complete');
		await screen.rerender({ value: 'plan' });
		expect(statesOf(screen.container)).toEqual(['completed', 'current', 'upcoming']);
		expect(textOf(screen.container, 'state')).toBe('2/3 33%');
		expect(triggersOf(screen.container)[2].disabled).toBe(false);
	});

	it('can start with all of the steps completed', async () => {
		const { container } = await render(Fixture, {
			props: { value: 'review', completed: ['account', 'plan', 'review'] }
		});
		expect(statesOf(container)).toEqual(['completed', 'completed', 'completed']);
		expect(textOf(container, 'state')).toBe('3/3 100% lastcomplete');
	});

	it('completes an optional last step that the user skips', async () => {
		const onComplete = vi.fn();
		const steps = [STEPS[0], { ...STEPS[1], optional: true }];
		const { container } = await render(Fixture, {
			props: { steps, root: { defaultValue: 'plan', onComplete } }
		});
		expect(statesOf(container)).toEqual(['completed', 'current']);
		await page.getByRole('button', { name: 'Skip' }).click();
		expect(onComplete).toHaveBeenCalledOnce();
		expect(statesOf(container)).toEqual(['completed', 'completed']);
	});

	it('has no current step for a value that no step has', async () => {
		const { container } = await render(Fixture, { props: { value: 'other' } });
		expect(statesOf(container)).toEqual(['upcoming', 'upcoming', 'upcoming']);
		expect(textOf(container, 'state')).toContain('0/3 0%');
	});

	it('uses the texts of `getText`', async () => {
		const getText = vi.fn(({ key, index, count }: StepperTextDetails) =>
			key === 'completed'
				? 'Done'
				: key === 'step'
					? `${index + 1} out of ${count}`
					: key === 'optional'
						? null
						: undefined
		);
		const steps = [STEPS[0], STEPS[1], { ...STEPS[2], optional: true }];
		const { container } = await render(Fixture, { props: { steps, root: { getText } } });
		expect(triggersOf(container)[2].hasAttribute('aria-describedby')).toBe(false);
		await next().click();
		await expect
			.element(page.getByRole('button', { name: 'Account' }))
			.toHaveAccessibleDescription('Done');
		await expect.element(page.getByRole('status')).toMatchTextContent('2 out of 3');
		expect(getText).toHaveBeenCalledWith({ key: 'step', value: 'plan', index: 1, count: 3 });
	});

	it('gives the progress to CSS', async () => {
		const { container } = await render(Fixture, { props: {} });
		const root = container.querySelector<HTMLElement>('[data-stepper-root]')!;
		expect(root.style.getPropertyValue('--stepper-progress')).toBe('0%');
		await next().click();
		expect(parseFloat(root.style.getPropertyValue('--stepper-progress'))).toBeCloseTo(33.3, 1);
	});

	it('goes past disabled steps in the two directions', async () => {
		const steps = [STEPS[0], { ...STEPS[1], disabled: true }, STEPS[2]];
		const { container } = await render(Fixture, { props: { steps } });
		await next().click();
		expect(panelOf(container)).toBe('Review');
		await back().click();
		expect(panelOf(container)).toBe('Account');
	});

	it('lets the user go forward again to the step that they reached', async () => {
		const { container } = await render(Fixture, { props: { root: { defaultValue: 'review' } } });
		await userEvent.click(triggersOf(container)[0]);
		expect(statesOf(container)).toEqual(['current', 'upcoming', 'upcoming']);
		expect(triggersOf(container)[2].disabled).toBe(false);
		await userEvent.click(triggersOf(container)[2]);
		expect(statesOf(container)).toEqual(['completed', 'completed', 'current']);
	});

	it('resets the step and the completed steps', async () => {
		const { container } = await render(Fixture, { props: { root: { defaultValue: 'plan' } } });
		await next().click();
		await page.getByRole('button', { name: 'Start again' }).click();
		expect(panelOf(container)).toBe('Plan');
		expect(statesOf(container)).toEqual(['completed', 'current', 'upcoming']);
	});

	it('disables all of the controls', async () => {
		const { container } = await render(Fixture, { props: { root: { disabled: true } } });
		for (const trigger of triggersOf(container)) expect(trigger.disabled).toBe(true);
		await expect.element(next()).toBeDisabled();
		await page.getByRole('button', { name: 'Go to review' }).click();
		expect(panelOf(container)).toBe('Account');
	});

	describe('with `linear={false}`', () => {
		it('goes to each step at once, with no check', async () => {
			const validate = vi.fn(() => false);
			const { container } = await render(Fixture, {
				props: { root: { linear: false }, steps: withFirst({ validate }) }
			});
			await userEvent.click(triggersOf(container)[2]);
			expect(panelOf(container)).toBe('Review');
			expect(validate).not.toHaveBeenCalled();
			// A step that the user did not do is not completed.
			expect(statesOf(container)).toEqual(['upcoming', 'upcoming', 'current']);
		});

		it('goes to the step that is not complete at the end', async () => {
			const onComplete = vi.fn();
			const { container } = await render(Fixture, {
				props: { root: { linear: false, onComplete } }
			});
			await userEvent.click(triggersOf(container)[2]);
			await next().click();
			expect(onComplete).not.toHaveBeenCalled();
			expect(panelOf(container)).toBe('Account');
			expect(statesOf(container)).toEqual(['current', 'upcoming', 'completed']);
			await next().click();
			await next().click();
			await next().click();
			expect(onComplete).toHaveBeenCalledOnce();
			// The steps do not depend on each other: a look at one of them changes nothing.
			await userEvent.click(triggersOf(container)[0]);
			expect(panelOf(container)).toBe('Account');
			expect(statesOf(container)).toEqual(['completed', 'completed', 'completed']);
			expect(textOf(container, 'state')).toBe('1/3 100% firstcomplete');
		});
	});

	describe('checks', () => {
		it('stays in the step and gives the message', async () => {
			let answer: boolean | string = 'Use a work email';
			const { container } = await render(Fixture, {
				props: { steps: withFirst({ validate: () => answer }) }
			});
			await next().click();
			expect(panelOf(container)).toBe('Account');
			expect(textOf(container, 'error')).toBe('Use a work email');
			expect(container.querySelector('[data-stepper-item]')!.getAttribute('data-invalid')).toBe(
				'true'
			);
			await expect.element(page.getByRole('status')).toMatchTextContent('Use a work email');
			answer = false;
			await next().click();
			expect(textOf(container, 'error')).toBe('This step is not correct');
			answer = true;
			await next().click();
			expect(panelOf(container)).toBe('Plan');
			expect(container.querySelector('[data-invalid]')).toBeNull();
		});

		it('is pending while an async check has no answer', async () => {
			let answer!: (value: boolean) => void;
			const validate = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
			const { container } = await render(Fixture, { props: { steps: withFirst({ validate }) } });
			await next().click();
			expect(textOf(container, 'state')).toContain('pending');
			await expect.element(next()).toHaveAttribute('aria-busy', 'true');
			expect(container.querySelector('[data-stepper-item]')!.getAttribute('data-pending')).toBe(
				'true'
			);
			container.querySelector<HTMLElement>('[data-stepper-next]')!.click();
			expect(validate).toHaveBeenCalledOnce();
			answer(true);
			await expect.poll(() => panelOf(container)).toBe('Plan');
			expect(textOf(container, 'state')).not.toContain('pending');
		});

		it('goes on with its check when the steps get new props', async () => {
			let answer!: (value: boolean) => void;
			const validate = () => new Promise<boolean>((resolve) => (answer = resolve));
			const steps = withFirst({ validate });
			const screen = await render(Fixture, { props: { steps } });
			await next().click();
			await screen.rerender({ steps: steps.map((step) => ({ ...step, invalid: false })) });
			expect(textOf(screen.container, 'state')).toContain('pending');
			answer(true);
			await expect.poll(() => panelOf(screen.container)).toBe('Plan');
		});

		it('stops the check when the user goes back', async () => {
			let signal!: AbortSignal;
			let answer!: (value: boolean) => void;
			const steps = [
				STEPS[0],
				{
					...STEPS[1],
					validate: (options: { signal: AbortSignal }) => {
						signal = options.signal;
						return new Promise<boolean>((resolve) => (answer = resolve));
					}
				},
				STEPS[2]
			];
			const { container } = await render(Fixture, {
				props: { steps, root: { defaultValue: 'plan' } }
			});
			await next().click();
			await back().click();
			expect(signal.aborted).toBe(true);
			expect(panelOf(container)).toBe('Account');
			answer(true);
			await tick();
			expect(panelOf(container)).toBe('Account');
			expect(textOf(container, 'state')).not.toContain('pending');
		});

		it('is not pending after a check that throws', async () => {
			let fail!: (error: Error) => void;
			const validate = () => new Promise<boolean>((_, reject) => (fail = reject));
			const { container } = await render(Fixture, { props: { steps: withFirst({ validate }) } });
			const seen: unknown[] = [];
			const onRejection = (event: PromiseRejectionEvent) => {
				event.preventDefault();
				event.stopImmediatePropagation();
				seen.push(event.reason);
			};
			window.addEventListener('unhandledrejection', onRejection, { capture: true });
			await next().click();
			fail(new Error('No network'));
			await expect.poll(() => seen).toEqual([new Error('No network')]);
			window.removeEventListener('unhandledrejection', onRejection, { capture: true });
			expect(textOf(container, 'state')).not.toContain('pending');
			expect(panelOf(container)).toBe('Account');
		});

		it('stops the check when the stepper goes away', async () => {
			let signal!: AbortSignal;
			const validate = (options: { signal: AbortSignal }) => {
				signal = options.signal;
				return new Promise<boolean>(() => {});
			};
			const screen = await render(Fixture, { props: { steps: withFirst({ validate }) } });
			await next().click();
			screen.unmount();
			expect(signal.aborted).toBe(true);
		});

		it('checks the fields of the panel first', async () => {
			const validate = vi.fn(() => true);
			const { container } = await render(Fixture, {
				props: { steps: withFirst({ field: true, validate }) }
			});
			await next().click();
			const field = container.querySelector('input')!;
			expect(panelOf(container)).toBe('Account');
			expect(document.activeElement).toBe(field);
			expect(textOf(container, 'error')).not.toBe('');
			expect(validate).not.toHaveBeenCalled();
			await userEvent.type(field, 'a');
			expect(textOf(container, 'error')).toBe('');
			await next().click();
			expect(panelOf(container)).toBe('Plan');
		});

		it('checks before a trigger goes forward, and not before it goes back', async () => {
			const validate = vi.fn(() => false);
			const steps = [STEPS[0], { ...STEPS[1], validate }, STEPS[2]];
			const { container } = await render(Fixture, {
				props: { steps, value: 'plan', completed: ['account', 'plan'] }
			});
			await userEvent.click(triggersOf(container)[2]);
			expect(validate).toHaveBeenCalledOnce();
			expect(panelOf(container)).toBe('Plan');
			await userEvent.click(triggersOf(container)[0]);
			expect(validate).toHaveBeenCalledOnce();
			expect(panelOf(container)).toBe('Account');
		});

		it('goes past an optional step with no check', async () => {
			const steps = withFirst({ optional: true, field: true });
			const { container } = await render(Fixture, { props: { steps } });
			expect(triggersOf(container)[1].disabled).toBe(false);
			await page.getByRole('button', { name: 'Skip' }).click();
			expect(panelOf(container)).toBe('Plan');
			expect(statesOf(container)[0]).toBe('upcoming');
			// The next step is not optional.
			await page.getByRole('button', { name: 'Skip' }).click();
			expect(panelOf(container)).toBe('Plan');
		});
	});

	describe('focus', () => {
		it('goes to the new panel after a button, and stays on a trigger', async () => {
			const { container } = await render(Fixture, { props: {} });
			await next().click();
			const panel = container.querySelector('[data-stepper-content]:not([hidden], [data-exiting])');
			await expect.poll(() => document.activeElement).toBe(panel);
			await userEvent.click(triggersOf(container)[0]);
			await tick();
			expect(document.activeElement).toBe(triggersOf(container)[0]);
		});

		it('goes to the first field with `focusTarget="field"`, and nowhere with `none`', async () => {
			const steps = [STEPS[0], { ...STEPS[1], field: true }, STEPS[2]];
			const screen = await render(Fixture, { props: { steps, root: { focusTarget: 'field' } } });
			await next().click();
			await expect.poll(() => document.activeElement).toBe(screen.container.querySelector('input'));
			screen.unmount();
			const { container } = await render(Fixture, { props: { root: { focusTarget: 'none' } } });
			await next().click();
			await tick();
			expect(document.activeElement).toBe(container.querySelector('[data-stepper-next]'));
		});

		it('keeps the focus also when the browser does not focus a button on a click', async () => {
			const { container } = await render(Fixture, { props: {} });
			// Safari does not. This does the same in the other browsers.
			container.addEventListener('mousedown', (event) => event.preventDefault());
			await userEvent.click(triggersOf(container)[0]);
			expect(document.activeElement).toBe(triggersOf(container)[0]);
			expect(triggersOf(container)[0].hasAttribute('data-focus-visible')).toBe(false);
			await userEvent.keyboard('{ArrowRight}');
			await next().click();
			const panel = container.querySelector('[data-stepper-content]:not([hidden], [data-exiting])');
			await expect.poll(() => document.activeElement).toBe(panel);
		});

		it('goes to the new panel when a dialog around the stepper has the focus', async () => {
			const { container } = await render(Fixture, { props: { root: { linear: false } } });
			// In Safari, a click on a button of the consumer gives the focus to the dialog.
			container.tabIndex = -1;
			container.addEventListener('mousedown', (event) => {
				event.preventDefault();
				container.focus();
			});
			await page.getByRole('button', { name: 'Go to review' }).click();
			await expect.poll(() => panelOf(container)).toBe('Review');
			const panel = container.querySelector('[data-stepper-content]:not([hidden], [data-exiting])');
			await expect.poll(() => document.activeElement).toBe(panel);
		});

		it('does not take the focus from a different part of the page', async () => {
			const outside = document.createElement('input');
			document.body.append(outside);
			const screen = await render(Fixture, { props: { value: 'account' } });
			outside.focus();
			await screen.rerender({ value: 'plan' });
			expect(document.activeElement).toBe(outside);
			outside.remove();
		});
	});

	// The user is at the end of a long step, on its button.
	describe('scroll', () => {
		afterEach(() => window.scrollTo(0, 0));

		const topOf = (container: Element, selector = '[data-stepper-content]') =>
			Math.round(
				container
					.querySelector(`${selector}:not([hidden], [data-exiting])`)!
					.getBoundingClientRect().top
			);

		it('brings the start of the new step into view, forward and back', async () => {
			const { container } = await render(Fixture, { props: { panelClass: 'long-panel' } });
			await next().click();
			await expect.poll(() => topOf(container)).toBe(0);
			await back().click();
			await expect.poll(() => topOf(container)).toBe(0);
		});

		it('keeps the `scroll-margin-top` of the panel', async () => {
			const { container } = await render(Fixture, {
				props: { panelClass: 'long-panel anchored-panel' }
			});
			await next().click();
			await expect.poll(() => topOf(container)).toBe(60);
		});

		it('does not scroll to a step whose start is in view', async () => {
			document.body.style.paddingBottom = '2000px';
			// The indicator of a complete step moves the text of the list by 2px, and the scroll
			// anchoring of the browser can follow it. This test is about the scroll of the stepper.
			document.documentElement.style.overflowAnchor = 'none';
			await render(Fixture, { props: {} });
			window.scrollTo(0, 20);
			await next().click();
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(Math.round(window.scrollY)).toBe(20);
			document.body.style.paddingBottom = '';
			document.documentElement.style.overflowAnchor = '';
		});

		it('brings the item into view in a vertical list', async () => {
			const { container } = await render(Fixture, {
				props: { inItem: true, panelClass: 'long-panel', root: { orientation: 'vertical' } }
			});
			await next().click();
			await next().click();
			await back().click();
			const top = () =>
				Math.round(
					container.querySelectorAll('[data-stepper-item]')[1].getBoundingClientRect().top
				);
			await expect.poll(top).toBeGreaterThanOrEqual(0);
			expect(top()).toBeLessThan(window.innerHeight);
		});
	});

	describe('a list that scrolls sideways', () => {
		const many = ['1', '2', '3', '4', '5', '6'].map((value) => ({ value, title: value }));

		/** Whether the item of the current step is in the box of its list. */
		function isCurrentInList(container: Element) {
			const list = container.querySelector('[data-stepper-list]')!.getBoundingClientRect();
			const item = container
				.querySelector('[data-stepper-item][data-state="current"]')!
				.getBoundingClientRect();
			return item.left >= list.left - 1 && item.right <= list.right + 1;
		}

		it.each(['ltr', 'rtl'] as const)('keeps the current step in view, %s', async (dir) => {
			const { container } = await render(Fixture, {
				props: { steps: many, listClass: 'narrow-list', dir }
			});
			for (let i = 0; i < 5; i++) {
				await next().click();
				await expect.poll(() => isCurrentInList(container)).toBe(true);
			}
			for (let i = 0; i < 5; i++) {
				await back().click();
				await expect.poll(() => isCurrentInList(container)).toBe(true);
			}
		});

		it('shows the current step from the start', async () => {
			const props = { steps: many, listClass: 'narrow-list', root: { defaultValue: '5' } };
			const { container } = await render(Fixture, { props });
			await expect.poll(() => isCurrentInList(container)).toBe(true);
		});
	});

	describe('a field that is missing at the end', () => {
		async function expectReport(container: Element) {
			await expect.poll(() => document.activeElement).toBe(container.querySelector('input'));
			const field = container.querySelector('input')!;
			await expect.poll(() => textOf(container, 'error')).toBe(field.validationMessage);
			// The browser shows its message one frame after the focus.
			await new Promise(requestAnimationFrame);
			await new Promise(requestAnimationFrame);
			// Firefox keeps the message of the browser over the next test, where it takes a click.
			field.blur();
		}

		it('gets the focus and its message, in a step to complete', async () => {
			const onInvalid = vi.fn((event: Event) => event.preventDefault());
			const steps = withFirst({ field: true });
			const { container } = await render(Fixture, { props: { steps, root: { linear: false } } });
			container.querySelector('input')!.addEventListener('invalid', onInvalid);
			await userEvent.click(triggersOf(container)[2]);
			await next().click();
			await expectReport(container);
			expect(onInvalid).toHaveBeenCalled();
		});

		it('gets them in a step that the user did not open', async () => {
			const steps = [STEPS[0], { ...STEPS[1], field: true }, STEPS[2]];
			const props = { steps, value: 'review', completed: ['account'], root: { linear: false } };
			const { container } = await render(Fixture, { props });
			await next().click();
			await expectReport(container);
		});

		it('gets them in a step that was complete', async () => {
			const steps = withFirst({ field: true });
			const props = {
				steps,
				value: 'review',
				completed: ['account', 'plan'],
				forceMount: true,
				root: { linear: false, focusTarget: 'none' as const }
			};
			const { container } = await render(Fixture, { props });
			await next().click();
			await expectReport(container);
		});
	});

	it('runs the checks of the fields again after an async check', async () => {
		let answer!: (value: boolean) => void;
		const validate = () => new Promise<boolean>((resolve) => (answer = resolve));
		const steps = withFirst({ field: true, validate });
		const { container } = await render(Fixture, { props: { steps } });
		const field = container.querySelector('input')!;
		await userEvent.fill(field, 'a');
		await next().click();
		await userEvent.fill(field, '');
		answer(true);
		await expect.poll(() => textOf(container, 'state')).not.toContain('pending');
		expect(panelOf(container)).toBe('Account');
		expect(textOf(container, 'error')).toBe(field.validationMessage);
		expect(document.activeElement).toBe(field);
		field.blur();
	});

	it('gives the focus to the first step when the button of a reset goes away', async () => {
		const { container } = await render(Fixture, {
			props: { againAtEnd: true, inItem: true, root: { orientation: 'vertical' } }
		});
		await next().click();
		await next().click();
		await next().click();
		const again = page.getByRole('button', { name: 'Again', exact: true });
		(again.element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => document.activeElement)
			.toBe(container.querySelector('[data-stepper-content]:not([hidden], [data-exiting])'));
		expect(panelOf(container)).toBe('Account');
	});

	// Alt and an arrow is the history of the browser.
	it('leaves a key of a trigger with a modifier to the browser', async () => {
		const { container } = await render(Fixture, { props: { root: { linear: false } } });
		const trigger = triggersOf(container)[1];
		trigger.focus();
		for (const modifier of ['altKey', 'ctrlKey', 'metaKey'] as const) {
			const event = new KeyboardEvent('keydown', {
				key: 'ArrowLeft',
				[modifier]: true,
				bubbles: true,
				cancelable: true
			});
			expect(trigger.dispatchEvent(event)).toBe(true);
			expect(document.activeElement).toBe(trigger);
		}
	});

	// The focus goes to the field of the next step while the key is still down.
	it('does not go on for a repeat of a held `Enter`', async () => {
		const steps = [{ ...STEPS[0], field: true }, STEPS[1], STEPS[2]];
		const { container } = await render(Fixture, { props: { steps, inForm: true } });
		const field = container.querySelector('input')!;
		await userEvent.fill(field, 'a');
		const init = { key: 'Enter', repeat: true, bubbles: true, cancelable: true };
		// Canceled, thus the browser does not submit the form either.
		expect(field.dispatchEvent(new KeyboardEvent('keydown', init))).toBe(false);
		await tick();
		expect(panelOf(container)).toBe('Account');
	});

	describe('the order of the steps', () => {
		/** The number and the texts of each trigger, with no spaces. */
		const namesOf = (container: Element) =>
			triggersOf(container).map((trigger) => trigger.textContent!.replace(/\s/g, ''));

		it.each([0, 1, 2])('stays after a new object for the step at %i', async (at) => {
			const steps = [
				{ value: 'account', title: 'Account' },
				{ value: 'plan', title: 'Plan' },
				{ value: 'review', title: 'Review' }
			];
			const screen = await render(Fixture, { props: { steps } });
			await screen.rerender({
				steps: steps.map((step, index) => (index === at ? { ...step } : step))
			});
			await new Promise(requestAnimationFrame);
			expect(namesOf(screen.container)).toEqual(['1Account', '2Plan', '3Review']);
		});

		it('follows the page when a step comes in a wrapper that the list had', async () => {
			const props = { steps: ['account', 'plan'], leave: { duration: 0 }, first: null };
			const screen = await render(LeaveFixture, { props });
			await screen.rerender({ ...props, first: 'intro' });
			await expect.poll(() => namesOf(screen.container)).toEqual(['1intro', '2account', '3plan']);
		});

		it.each([0, 1, 2])('follows the page with a new value in its place at %i', async (at) => {
			const steps = ['account', 'plan', 'review'];
			const props = { steps, leave: { duration: 0 }, byIndex: true };
			const screen = await render(LeaveFixture, { props });
			const next = steps.map((step, index) => (index === at ? 'profile' : step));
			await screen.rerender({ ...props, steps: next });
			await expect
				.poll(() => namesOf(screen.container))
				.toEqual(next.map((value, index) => `${index + 1}${value}`));
			// The first step is the current one, also when its value is the one that changed.
			const items = screen.container.querySelectorAll('[data-stepper-item]');
			expect(items[0].getAttribute('data-state')).toBe('current');
		});
	});

	// The steps that come with a new value are not in their place yet when the move is read.
	describe('a move to a step that comes with it', () => {
		const stepsOf = (values: string) => [...values].map((value) => ({ value }));

		it.each([
			['before the current one', 2, 'axbc', 'x', 'previous', 'completed current upcoming upcoming'],
			[
				'with a second one, before the current one',
				2,
				'axybc',
				'y',
				'previous',
				'completed completed current upcoming upcoming'
			],
			[
				'first of two, before the current one',
				2,
				'axybc',
				'x',
				'previous',
				'completed current upcoming upcoming upcoming'
			],
			[
				'after the current one',
				0,
				'abxyc',
				'y',
				'next',
				'completed completed completed current upcoming'
			]
		])('takes the order of the page: %s', async (_, presses, values, value, direction, states) => {
			const screen = await render(Fixture, { props: { steps: stepsOf('abc') } });
			for (let press = 0; press < presses; press++) await next().click();
			await screen.rerender({ steps: stepsOf(values), value });
			await expect.poll(() => panelOf(screen.container)).toBe(value);
			await new Promise(requestAnimationFrame);
			expect(statesOf(screen.container)).toEqual(states.split(' '));
			const panel = screen.container.querySelector('[data-stepper-content][data-state="current"]');
			expect(panel!.getAttribute('data-direction')).toBe(direction);
		});
	});

	describe('the focus in a step that goes away', () => {
		const withFields = STEPS.map((step) => ({ ...step, field: true }));
		const panelIn = (container: Element) =>
			container.querySelector('[data-stepper-content]:not([hidden], [data-exiting])');
		const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

		// Svelte warns when code reads a prop of a part that is gone.
		it('gives no warning when the trigger with the focus goes away', async () => {
			const screen = await render(Fixture, { props: { steps: STEPS } });
			triggersOf(screen.container)[0].focus();
			const warn = vi.spyOn(console, 'warn');
			await screen.rerender({ steps: STEPS.slice(1) });
			await settle();
			expect(warn.mock.calls.join()).not.toContain('derived_inert');
			warn.mockRestore();
		});

		it('gives no warning when the whole stepper goes away', async () => {
			const props = { steps: ['account', 'plan', 'review'], leave: { duration: 0 } };
			const screen = await render(LeaveFixture, { props });
			triggersOf(screen.container)[0].focus();
			// The props change before, thus a read of them after the unmount finds them stale.
			await screen.rerender({ ...props, steps: ['plan', 'review'] });
			await settle();
			const warn = vi.spyOn(console, 'warn');
			screen.unmount();
			await settle();
			expect(warn.mock.calls.join()).not.toContain('derived_inert');
			warn.mockRestore();
		});

		it('goes to the panel of the step that takes its place', async () => {
			const screen = await render(Fixture, { props: { steps: withFields } });
			screen.container.querySelector('input')!.focus();
			await screen.rerender({ steps: withFields.slice(1) });
			await expect.poll(() => document.activeElement).toBe(panelIn(screen.container));
			expect(panelOf(screen.container)).toBe('Plan');
		});

		it('goes to its first field with `focusTarget="field"`', async () => {
			const props = { steps: withFields, root: { focusTarget: 'field' as const } };
			const screen = await render(Fixture, { props });
			screen.container.querySelector('input')!.focus();
			await screen.rerender({ steps: withFields.slice(1) });
			await expect
				.poll(() => document.activeElement)
				.toBe(screen.container.querySelector('input[name="plan"]'));
		});

		it.each(['panel', 'none'] as const)(
			'goes from a trigger to the trigger of the current step, with `focusTarget="%s"`',
			async (focusTarget) => {
				const screen = await render(Fixture, { props: { root: { focusTarget } } });
				triggersOf(screen.container)[0].focus();
				await screen.rerender({ steps: STEPS.slice(1) });
				await expect.poll(() => document.activeElement).toBe(triggersOf(screen.container)[0]);
				expect(panelOf(screen.container)).toBe('Plan');
			}
		);

		it('goes from a panel to the trigger with `focusTarget="none"`', async () => {
			const props = { steps: withFields, root: { focusTarget: 'none' as const } };
			const screen = await render(Fixture, { props });
			screen.container.querySelector('input')!.focus();
			await screen.rerender({ steps: withFields.slice(1) });
			await expect.poll(() => document.activeElement).toBe(triggersOf(screen.container)[0]);
		});

		it('goes to the current step when the trigger of a different one goes away', async () => {
			const props = { root: { linear: false } };
			const screen = await render(Fixture, { props });
			triggersOf(screen.container)[2].focus();
			await screen.rerender({ steps: STEPS.slice(0, 2) });
			await expect.poll(() => document.activeElement).toBe(triggersOf(screen.container)[0]);
		});

		it('follows a consumer that sets the new value in the same change', async () => {
			const screen = await render(Fixture, { props: { steps: withFields, value: 'account' } });
			screen.container.querySelector('input')!.focus();
			await screen.rerender({ steps: withFields.slice(1), value: 'review' });
			await expect.poll(() => document.activeElement).toBe(panelIn(screen.container));
			expect(panelOf(screen.container)).toBe('Review');
		});

		it('goes on after a removal in the middle of an async check', async () => {
			let answer!: (value: boolean) => void;
			const validate = () => new Promise<boolean>((resolve) => (answer = resolve));
			const steps = [{ ...withFields[0], validate }, ...withFields.slice(1)];
			const screen = await render(Fixture, { props: { steps, inForm: true } });
			const field = screen.container.querySelector('input')!;
			await userEvent.fill(field, 'a');
			await userEvent.keyboard('{Enter}');
			expect(textOf(screen.container, 'state')).toContain('pending');
			await screen.rerender({ steps: steps.slice(1) });
			await expect.poll(() => document.activeElement).toBe(panelIn(screen.container));
			answer(true);
			await settle();
			expect(panelOf(screen.container)).toBe('Plan');
			expect(textOf(screen.container, 'state')).not.toContain('pending');
			expect(document.activeElement).toBe(panelIn(screen.container));
		});

		it('leaves a focus that is in a different part of the page', async () => {
			const outside = document.createElement('input');
			document.body.append(outside);
			const screen = await render(Fixture, { props: { steps: withFields } });
			screen.container.querySelector('input')!.focus();
			outside.focus();
			await screen.rerender({ steps: withFields.slice(1) });
			await settle();
			expect(document.activeElement).toBe(outside);
			outside.remove();
		});

		it('takes no focus after the user left the stepper', async () => {
			const screen = await render(Fixture, { props: { steps: withFields } });
			const field = screen.container.querySelector('input')!;
			field.focus();
			// As a press on the page does.
			field.blur();
			await settle();
			await screen.rerender({ steps: withFields.slice(1) });
			await settle();
			expect(document.activeElement).toBe(document.body);
		});

		// A new value drops the note of a hidden element after one frame: some frames are more.
		const frames = async () => {
			for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
		};
		const withoutAccountField = [{ ...withFields[0], field: false }, ...withFields.slice(1)];

		it.each([
			['a control that went away while its step stayed', { steps: withoutAccountField }],
			['a field that a new value removed', { steps: withFields, value: 'review' }],
			['a field that a new value hid', { steps: withFields, value: 'review', forceMount: true }],
			[
				'a field that a new value hid, with new props for the steps',
				{ steps: withFields.map((step) => ({ ...step })), value: 'review' }
			]
		])('takes no focus later for %s', async (_, change) => {
			const props = { steps: withFields, forceMount: 'forceMount' in change };
			const screen = await render(Fixture, { props });
			screen.container.querySelector('input')!.focus();
			await screen.rerender(change);
			await frames();
			expect(document.activeElement).toBe(document.body);
			await screen.rerender({ ...change, steps: change.steps.slice(1) });
			await settle();
			expect(document.activeElement).toBe(document.body);
		});

		it('takes no focus later for a control that removed itself', async () => {
			const screen = await render(Fixture, { props: { steps: withFields } });
			const button = document.createElement('button');
			panelIn(screen.container)!.append(button);
			button.focus();
			button.remove();
			await settle();
			await screen.rerender({ steps: withFields.slice(1) });
			await settle();
			expect(document.activeElement).toBe(document.body);
		});

		it('goes on after new props for the steps and then a removal', async () => {
			const screen = await render(Fixture, { props: { steps: withFields } });
			const field = screen.container.querySelector('input')!;
			field.focus();
			const steps = withFields.map((step) => ({ ...step }));
			await screen.rerender({ steps });
			await settle();
			expect(document.activeElement).toBe(field);
			await screen.rerender({ steps: steps.slice(1) });
			await expect.poll(() => document.activeElement).toBe(panelIn(screen.container));
		});

		it('goes on when the step goes away one change after its new value', async () => {
			const screen = await render(Fixture, { props: { steps: withFields } });
			screen.container.querySelector('input')!.focus();
			// No frame between the two changes.
			const first = screen.rerender({ value: 'review' });
			await tick();
			await Promise.all([first, screen.rerender({ steps: withFields.slice(1) })]);
			await expect.poll(() => document.activeElement).toBe(panelIn(screen.container));
			expect(panelOf(screen.container)).toBe('Review');
		});

		it.each([
			['its item', { duration: 100 }, false, undefined],
			['its item and its panel, after a delay', { delay: 80, duration: 80 }, true, undefined],
			['its item, with a new value in the same change', { duration: 100 }, false, 'review']
		])(
			'goes on after a step that leaves with a transition of %s',
			async (_, leave, panels, next) => {
				const steps = ['account', 'plan', 'review'];
				const props = { steps, leave, panels, value: next && 'account' };
				const screen = await render(LeaveFixture, { props });
				screen.container.querySelector('input')!.focus();
				await screen.rerender({ ...props, steps: steps.slice(1), value: next });
				const held = () => document.activeElement?.closest('[data-stepper-content]');
				await expect
					.poll(() => held()?.querySelector('input')?.ariaLabel)
					.toBe(`Field ${next ?? 'plan'}`);
			}
		);

		it('goes on when an item that is keyed by its place takes the next step', async () => {
			const props = { steps: ['account', 'plan', 'review'], leave: { duration: 0 }, byIndex: true };
			const screen = await render(LeaveFixture, { props });
			screen.container.querySelector('input')!.focus();
			await screen.rerender({ ...props, steps: ['plan', 'review'] });
			await expect.poll(() => document.activeElement).toBe(panelIn(screen.container));
		});

		it('takes no focus when the stepper itself goes away', async () => {
			const screen = await render(Fixture, { props: { steps: withFields } });
			const field = screen.container.querySelector('input')!;
			field.focus();
			const focus = vi.spyOn(HTMLElement.prototype, 'focus');
			screen.unmount();
			await settle();
			expect(focus).not.toHaveBeenCalled();
			expect(document.activeElement).toBe(document.body);
			focus.mockRestore();
		});

		// With no step there is nothing to focus, and a later change must not move the focus.
		it('does nothing when the last step that is left goes away', async () => {
			const screen = await render(Fixture, { props: { steps: [withFields[0]] } });
			screen.container.querySelector('input')!.focus();
			await screen.rerender({ steps: [] });
			await settle();
			expect(document.activeElement).toBe(document.body);
			await screen.rerender({ steps: STEPS });
			await screen.rerender({ steps: STEPS.slice(1) });
			await settle();
			expect(document.activeElement).toBe(document.body);
		});
	});

	it('announces the new step', async () => {
		await render(Fixture, { props: {} });
		await next().click();
		await expect.element(page.getByRole('status')).toMatchTextContent('Step 2 of 3');
	});

	describe('dynamic steps', () => {
		it('puts a new step in the order of the page', async () => {
			const screen = await render(Fixture, { props: { steps: [STEPS[0], STEPS[2]] } });
			await screen.rerender({ steps: STEPS });
			await expect.poll(() => textOf(screen.container, 'state')).toBe('1/3 0% first');
			await next().click();
			expect(panelOf(screen.container)).toBe('Plan');
			const numbers = [...screen.container.querySelectorAll('[data-stepper-indicator]')];
			expect(numbers.map((number) => number.textContent!.trim())).toEqual(['', '2', '3']);
		});

		it('follows a new order', async () => {
			const screen = await render(Fixture, { props: { steps: STEPS } });
			await screen.rerender({ steps: [STEPS[0], STEPS[2], STEPS[1]] });
			await expect
				.poll(() => screen.container.querySelectorAll('[data-stepper-indicator]')[1].textContent)
				.toContain('2');
			await next().click();
			expect(panelOf(screen.container)).toBe('Review');
		});

		it('does not go to a disabled step when the current one goes away', async () => {
			const last = { ...STEPS[2], disabled: true };
			const screen = await render(Fixture, { props: { steps: [STEPS[0], STEPS[1], last] } });
			await screen.rerender({ value: 'plan' });
			await screen.rerender({ steps: [STEPS[0], last], value: 'plan' });
			await expect.poll(() => panelOf(screen.container)).toBe('Account');
		});

		it('goes to the step in its place when the current one goes away', async () => {
			const screen = await render(Fixture, {
				props: { steps: STEPS, root: { defaultValue: 'plan' } }
			});
			await screen.rerender({ steps: [STEPS[0], STEPS[2]], value: 'plan' });
			await expect.poll(() => panelOf(screen.container)).toBe('Review');
			await screen.rerender({ steps: [STEPS[0]], value: 'review' });
			await expect.poll(() => panelOf(screen.container)).toBe('Account');
			await screen.rerender({ steps: [] });
			expect(textOf(screen.container, 'state')).toMatch(/\/0 0%/);
		});
	});

	describe('in a form', () => {
		const setup = async (steps: TestStep[], root = {}, onreset?: (event: Event) => void) => {
			const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
			const props = { steps, root, inForm: true, onsubmit, onreset };
			return { onsubmit, ...(await render(Fixture, { props })) };
		};

		it('sends the fields of all the steps at the end, and not before', async () => {
			const { container, onsubmit } = await setup([
				{ ...STEPS[0], field: true },
				{ ...STEPS[1], field: true }
			]);
			await userEvent.type(container.querySelector('input')!, 'one');
			await next().click();
			expect(onsubmit).not.toHaveBeenCalled();
			await userEvent.type(container.querySelectorAll('input')[1], 'two');
			await next().click();
			expect(onsubmit).toHaveBeenCalledOnce();
			const data = new FormData(container.querySelector('form')!);
			expect([...data.entries()]).toEqual([
				['account', 'one'],
				['plan', 'two']
			]);
		});

		it('goes to the next step with `Enter`', async () => {
			const { container, onsubmit } = await setup([
				{ ...STEPS[0], field: true },
				{ ...STEPS[1], field: true }
			]);
			await userEvent.type(container.querySelector('input')!, 'one{Enter}');
			expect(panelOf(container)).toBe('Plan');
			await userEvent.type(container.querySelectorAll('input')[1], 'two{Enter}');
			expect(onsubmit).toHaveBeenCalledOnce();
		});

		it('ignores an `Enter` that ends an IME composition', async () => {
			const { container } = await setup([{ ...STEPS[0], field: true }, STEPS[1]]);
			const field = container.querySelector('input')!;
			field.value = 'x';
			field.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })
			);
			await tick();
			expect(panelOf(container)).toBe('Account');
		});

		it('makes a submit button in the middle go to the next step', async () => {
			const { container, onsubmit } = await setup(STEPS);
			const send = page.getByRole('button', { name: 'Send' });
			await send.click();
			expect(panelOf(container)).toBe('Plan');
			await send.click();
			await send.click();
			expect(onsubmit).toHaveBeenCalledOnce();
		});

		it('waits for the check of the last step before a submit', async () => {
			let answer!: (value: boolean) => void;
			const validate = () => new Promise<boolean>((resolve) => (answer = resolve));
			const { onsubmit } = await setup([{ ...STEPS[0], validate }]);
			await page.getByRole('button', { name: 'Send' }).click();
			expect(onsubmit).not.toHaveBeenCalled();
			answer(true);
			await expect.poll(() => onsubmit.mock.calls.length).toBe(1);
		});

		it('goes to the panel with the field that is not correct', async () => {
			const { container, onsubmit } = await setup([{ ...STEPS[0], field: true }, STEPS[1]], {
				linear: false
			});
			await userEvent.click(triggersOf(container)[1]);
			await next().click();
			expect(panelOf(container)).toBe('Account');
			expect(onsubmit).not.toHaveBeenCalled();
		});

		it('goes back to the start with a reset of the form', async () => {
			const { container } = await setup(STEPS);
			await next().click();
			await page.getByRole('button', { name: 'Reset the form' }).click();
			expect(panelOf(container)).toBe('Account');
			expect(statesOf(container)).toEqual(['current', 'upcoming', 'upcoming']);
		});

		it('stays on its step when the page stops the reset', async () => {
			const onreset = vi.fn((event: Event) => event.preventDefault());
			const { container } = await setup(STEPS, {}, onreset);
			await next().click();
			await page.getByRole('button', { name: 'Reset the form' }).click();
			expect(onreset).toHaveBeenCalledOnce();
			expect(panelOf(container)).toBe('Plan');
			expect(statesOf(container)).toEqual(['completed', 'current', 'upcoming']);
		});

		it('lets the browser put a native field of a panel back to its default', async () => {
			const { container } = await setup([{ value: 'account', field: true }, { value: 'plan' }]);
			const field = container.querySelector('input')!;
			field.defaultValue = 'first';
			await userEvent.fill(field, 'other');
			await next().click();
			container.querySelector('form')!.reset();
			expect(field.value).toBe('first');
			expect(panelOf(container)).toBe('account');
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect([field.value, field.defaultValue]).toEqual(['first', 'first']);
		});

		it('leaves the form when it goes away', async () => {
			const form = document.createElement('form');
			document.body.append(form);
			const onsubmit = vi.fn((event: Event) => event.preventDefault());
			form.addEventListener('submit', onsubmit);
			const screen = await render(Fixture, { props: {}, target: form });
			form.requestSubmit();
			expect(onsubmit).not.toHaveBeenCalled();
			screen.unmount();
			form.requestSubmit();
			expect(onsubmit).toHaveBeenCalledOnce();
			form.remove();
		});
	});

	it.each([
		'List',
		'Item',
		'Trigger',
		'Indicator',
		'Title',
		'Description',
		'Separator',
		'Content',
		'Previous',
		'Next'
	] as const)('tells where %s must be', async (part) => {
		await expect(render(Orphan, { props: { part } })).rejects.toThrow(
			/must be used inside a Stepper\./
		);
	});
});
