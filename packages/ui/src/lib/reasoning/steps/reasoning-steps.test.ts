import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest, { type TestStep } from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

const STEPS: TestStep[] = [
	{ id: 'a', kind: 'search', label: 'Search', detail: 'Query', input: '{"q":1}' },
	{ id: 'b', kind: 'read', label: 'Read' },
	{ id: 'c', kind: 'tool', label: 'Tool', detail: 'Call' },
	{ id: 'd', kind: 'code', label: 'Code', detail: 'Run' }
];

describe('Reasoning.Steps', () => {
	it('is a list, and each step is a list item', async () => {
		await render(ReasoningTest, { defaultOpen: true, steps: STEPS });
		const list = byTestId('steps')!;
		expect(list.getAttribute('role')).toBe('list');
		expect(list.getAttribute('aria-label')).toBe('Steps');
		expect(list.getAttribute('data-reasoning-steps')).toBe('true');
		const items = [...list.children].filter((child) => child.getAttribute('role') === 'listitem');
		expect(items).toHaveLength(4);
	});

	it('moves the focus between the step triggers with the arrow keys, Home and End', async () => {
		await render(ReasoningTest, { defaultOpen: true, steps: STEPS });
		const a = byTestId<HTMLButtonElement>('step-trigger-a')!;
		const c = byTestId<HTMLButtonElement>('step-trigger-c')!;
		const d = byTestId<HTMLButtonElement>('step-trigger-d')!;
		// The detail of `a` is open: the trigger of its input block is not a stop of the arrows.
		a.click();
		await expect.poll(() => byTestId('input-trigger-a')).not.toBeNull();

		a.focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(c);
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(d);
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(a);
		await userEvent.keyboard('{ArrowUp}');
		expect(document.activeElement).toBe(d);
		await userEvent.keyboard('{Home}');
		expect(document.activeElement).toBe(a);
		await userEvent.keyboard('{End}');
		expect(document.activeElement).toBe(d);

		// Tab still goes through each trigger.
		a.focus();
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(byTestId('input-trigger-a'));
	});

	it('keeps the step elements, and stays fast, for 500 steps and a long text', async () => {
		const many = (count: number, running = -1): TestStep[] =>
			Array.from({ length: count }, (_, index) => ({
				id: String(index),
				kind: index % 2 ? 'search' : 'tool',
				status: index === running ? 'running' : 'done',
				label: `Step ${index}`
			}));
		let text = '';
		const start = performance.now();
		const screen = await render(ReasoningTest, {
			defaultOpen: true,
			streaming: true,
			steps: many(500, 499),
			contentStyle: 'height: 200px; overflow-y: auto'
		});
		const mountTime = performance.now() - start;
		expect(document.querySelectorAll('[data-reasoning-step]')).toHaveLength(500);
		const first = byTestId('step-0');

		// A token at a time: 300 changes of the text.
		const streamStart = performance.now();
		for (let index = 0; index < 300; index++) {
			text += `token ${index} `;
			await screen.rerender({ text });
		}
		const streamTime = performance.now() - streamStart;

		// One more step, and a new status for the last one.
		const steps = many(501, 500);
		await screen.rerender({ steps });
		expect(byTestId('step-0')).toBe(first);
		expect(byTestId('step-499')?.getAttribute('data-status')).toBe('done');
		expect(byTestId('step-500')?.getAttribute('data-status')).toBe('running');
		await expect.poll(() => byTestId('status-text')?.textContent).toBe('Step 500');

		// Budgets far above a normal run: they catch a full render per token, not noise.
		expect(mountTime).toBeLessThan(3000);
		expect(streamTime / 300).toBeLessThan(30);
	});
});
