import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest from '../root/reasoning-test.svelte';
import StepTriggerAloneTest from './reasoning-step-trigger-alone-test.svelte';
import { pressFocusesButtons } from '../../test-utils/press-focus.js';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.StepTrigger', () => {
	it('opens and closes the detail of its step with a click, Enter and Space', async () => {
		await render(ReasoningTest, {
			defaultOpen: true,
			steps: [{ id: 'a', kind: 'search', label: 'Search', detail: 'Three results' }]
		});
		const trigger = byTestId<HTMLButtonElement>('step-trigger-a')!;
		const content = byTestId('step-content-a')!;
		expect(trigger.getAttribute('data-reasoning-step-trigger')).toBe('true');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(trigger.getAttribute('aria-controls')).toBe(content.id);
		expect(content.hidden).toBe(true);

		await userEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(byTestId('step-a')?.getAttribute('data-open')).toBe('true');
		await expect.poll(() => content.textContent).toContain('Three results');

		// Safari gives no focus to a button that is pressed, thus the keys need the focus. The
		// trigger does what a plain button does in the same browser.
		const focusedByPress = document.activeElement === trigger;
		expect(focusedByPress).toBe(await pressFocusesButtons());
		trigger.focus();

		await userEvent.keyboard('{Enter}');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		await userEvent.keyboard(' ');
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(document.activeElement).toBe(trigger);
		// The reasoning stays open: the step has its own state.
		expect(byTestId('trigger')?.getAttribute('aria-expanded')).toBe('true');
	});

	it('does not announce an expanded state while its step has no content', async () => {
		await render(StepTriggerAloneTest);
		const trigger = byTestId<HTMLButtonElement>('step-trigger')!;
		await expect.poll(() => trigger.hasAttribute('aria-expanded')).toBe(false);
		expect(trigger.hasAttribute('aria-controls')).toBe(false);

		// A click has nothing to open, and the trigger stays silent.
		await userEvent.click(trigger);
		expect(trigger.hasAttribute('aria-expanded')).toBe(false);
	});

	it('announces the expanded state when the content comes and takes it back when it goes', async () => {
		await render(StepTriggerAloneTest);
		const trigger = byTestId<HTMLButtonElement>('step-trigger')!;
		await expect.poll(() => trigger.hasAttribute('aria-expanded')).toBe(false);

		await userEvent.click(byTestId('add-content')!);
		const content = byTestId('step-content')!;
		await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('false');
		expect(trigger.getAttribute('aria-controls')).toBe(content.id);

		await userEvent.click(byTestId('remove-content')!);
		await expect.poll(() => trigger.hasAttribute('aria-expanded')).toBe(false);
		expect(trigger.hasAttribute('aria-controls')).toBe(false);
	});
});
