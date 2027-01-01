import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { panelOf, triggersOf } from '../../test-utils/stepper.js';
import Fixture from '../root/stepper-test.svelte';

const free = { root: { linear: false } };

describe('Stepper.Trigger', () => {
	it('has the name of the title, and the description with the state', async () => {
		await render(Fixture, { props: { value: 'plan' } });
		const account = page.getByRole('button', { name: 'Account', exact: true });
		await expect.element(account).toHaveAccessibleDescription('Your email Completed');
		await expect
			.element(page.getByRole('button', { name: 'Plan', exact: true }))
			.toHaveAttribute('aria-current', 'step');
	});

	it('tells an error and an optional step', async () => {
		await render(Fixture, {
			props: {
				...free,
				steps: [
					{ value: 'a', invalid: true },
					{ value: 'b', optional: true }
				]
			}
		});
		await expect
			.element(page.getByRole('button', { name: 'a', exact: true }))
			.toHaveAccessibleDescription('Has an error');
		await expect
			.element(page.getByRole('button', { name: 'b', exact: true }))
			.toHaveAccessibleDescription('Optional');
	});

	it('moves the focus with the arrow keys, `Home` and `End`', async () => {
		const { container } = await render(Fixture, { props: free });
		const [a, b, c] = triggersOf(container);
		a.focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(b);
		expect(b.getAttribute('data-focus-visible')).toBe('true');
		await userEvent.keyboard('{End}');
		expect(document.activeElement).toBe(c);
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(c);
		await userEvent.keyboard('{Home}{ArrowDown}');
		expect(document.activeElement).toBe(a);
		expect(panelOf(container)).toBe('Account');
		await userEvent.keyboard('{ArrowRight}{Enter}');
		expect(panelOf(container)).toBe('Plan');
	});

	it('goes past the steps that the user cannot go to', async () => {
		const { container } = await render(Fixture, {
			props: {
				...free,
				steps: [{ value: 'a' }, { value: 'b', disabled: true }, { value: 'c' }]
			}
		});
		triggersOf(container)[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(triggersOf(container)[2]);
	});

	it('follows the direction of the text', async () => {
		const { container } = await render(Fixture, { props: { ...free, dir: 'rtl' } });
		triggersOf(container)[0].focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(triggersOf(container)[1]);
	});

	it('uses the vertical arrow keys in a vertical list', async () => {
		const { container } = await render(Fixture, {
			props: { root: { linear: false, orientation: 'vertical' }, dir: 'rtl' }
		});
		triggersOf(container)[0].focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(triggersOf(container)[1]);
		await userEvent.keyboard('{ArrowUp}');
		expect(document.activeElement).toBe(triggersOf(container)[0]);
	});
});
