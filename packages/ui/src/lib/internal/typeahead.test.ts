import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TypeaheadTest from './typeahead-test.svelte';

const LABELS = ['Apple', 'Apricot', 'Banana', 'Blueberry', 'Cherry', 'Chestnut'];

// One table for every component that moves its focus as the user types.
const CASES = [
	{ from: 'Apple', typed: 'b', to: 'Banana' },
	{ from: 'Apple', typed: 'bb', to: 'Blueberry' },
	{ from: 'Apple', typed: 'bbb', to: 'Banana' },
	{ from: 'Apple', typed: 'a', to: 'Apricot' },
	{ from: 'Banana', typed: 'ap', to: 'Apple' },
	{ from: 'Apple', typed: 'bl', to: 'Blueberry' },
	{ from: 'Apple', typed: 'ches', to: 'Chestnut' },
	{ from: 'Apple', typed: 'z', to: 'Apple' }
];

const COMPONENTS = [
	{ kind: 'menu', item: '[role="menuitem"]' },
	{ kind: 'listbox', item: '[role="option"]' },
	{ kind: 'select', item: '[role="option"]' },
	{ kind: 'tree', item: '[role="row"], [role="treeitem"]' },
	{ kind: 'menubar', item: '[role="menubar"] [role="menuitem"]' }
] as const;

const focused = () => document.activeElement?.textContent?.trim();

async function setup({ kind, item }: (typeof COMPONENTS)[number], from: string) {
	const screen = await render(TypeaheadTest, { kind, labels: LABELS });
	if (kind === 'menu') await screen.getByText('Open').click();
	if (kind === 'select') await screen.getByText('Choose').click();
	await expect.poll(() => document.querySelectorAll(item).length).toBe(LABELS.length);
	const start = [...document.querySelectorAll<HTMLElement>(item)][LABELS.indexOf(from)];
	// A panel that opens moves the focus itself first.
	await new Promise((resolve) => setTimeout(resolve, 100));
	start.focus();
	expect(focused()).toBe(from);
}

describe.each(COMPONENTS)('typeahead of $kind', (component) => {
	it.each(CASES)('goes from $from to $to when the user types "$typed"', async (typeahead) => {
		await setup(component, typeahead.from);
		await userEvent.keyboard(typeahead.typed);
		await expect.poll(focused).toBe(typeahead.to);
	});
});
