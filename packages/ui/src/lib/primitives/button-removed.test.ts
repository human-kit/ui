import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Fixture from './button-removed-test.svelte';

const PARTS = [
	'Button',
	'Accordion',
	'Collapsible',
	'Select',
	'Combobox',
	'Tabs',
	'Link',
	'Tooltip',
	'TimePicker',
	'Toast'
];

// Chromium sends `focusout` while Svelte takes the element out: a read of a prop there warns.
describe('a button that goes away with the focus', () => {
	it.each(PARTS)('gives no warning: %s', async (part) => {
		const screen = await render(Fixture, { props: { part } });
		await expect.element(screen.getByText('Go')).toBeInTheDocument();
		const button = screen.getByText('Go').element().closest<HTMLElement>('button, a')!;
		button.focus();
		expect(document.activeElement).toBe(button);
		const warn = vi.spyOn(console, 'warn');
		await screen.rerender({ part, gone: true });
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(warn.mock.calls.join()).not.toContain('derived_inert');
		warn.mockRestore();
	});
});
