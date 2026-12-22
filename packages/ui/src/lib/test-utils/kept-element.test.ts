import { flushSync } from 'svelte';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import KeptElementTest from './kept-element-test.svelte';

const TRIGGERS = ['dialog', 'drawer', 'popover', 'tooltip', 'menu', 'submenu', 'plot'];

// Svelte gives the value of a prop again when the props of the parent change. A part that
// nothing binds then loses what it wrote to the prop, unless it keeps it.
it('keeps its own element when other props change', async () => {
	const elements: Record<string, () => Element | null | undefined> = {};
	const screen = await render(KeptElementTest, { version: 1, elements });
	const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
	const check = () => {
		for (const name of TRIGGERS) expect(elements[name](), name).toBe(byId(name));
	};
	await expect.poll(() => byId('composer').contentEditable).toBe('true');
	check();

	await screen.rerender({ version: 2 });
	flushSync();
	expect(byId('dialog').dataset.version).toBe('2');
	check();
	expect(byId('composer').contentEditable).toBe('true');

	// The scroll follows the text while the content knows its element.
	const content = byId('reasoning');
	content.scrollTop = 0;
	(screen.component as unknown as { jump(): void }).jump();
	expect(content.scrollTop).toBeGreaterThan(0);
});
