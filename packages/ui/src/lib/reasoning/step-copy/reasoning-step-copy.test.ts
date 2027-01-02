import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.StepCopy', () => {
	it('gives the value of its block to onCopy, and writes nothing itself', async () => {
		const onCopy = vi.fn();
		const writeText = vi.spyOn(navigator.clipboard, 'writeText');
		await render(ReasoningTest, {
			defaultOpen: true,
			onCopy,
			steps: [{ id: 'a', label: 'Call', input: '{"q":"x"}', output: 'Result' }]
		});
		await userEvent.click(byTestId('step-trigger-a')!);

		const copyInput = byTestId<HTMLButtonElement>('input-copy-a')!;
		expect(copyInput.getAttribute('type')).toBe('button');
		expect(copyInput.getAttribute('data-reasoning-step-copy')).toBe('true');
		// The copy works on a closed block too.
		await userEvent.click(copyInput);
		expect(onCopy).toHaveBeenLastCalledWith('{"q":"x"}');

		byTestId<HTMLButtonElement>('output-copy-a')!.focus();
		await userEvent.keyboard('{Enter}');
		expect(onCopy).toHaveBeenLastCalledWith('Result');
		expect(onCopy).toHaveBeenCalledTimes(2);
		expect(writeText).not.toHaveBeenCalled();
		writeText.mockRestore();
	});
});
