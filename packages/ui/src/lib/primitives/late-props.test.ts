import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LatePropsTest from './late-props-test.svelte';

// Each part mounts without a prop to spread, so it renders its copy without `{...restProps}`.
const PARTS = {
	'Button.Root': '#plain button',
	'Button.Root (trigger copy)': '#trigger button',
	'Toggle.Root': '#toggle button',
	'ToggleGroup.Root': '#group > *',
	'Tabs.Tab': '#tabs [role="tab"]',
	'Tabs.Panel': '#tabs [role="tabpanel"]'
};

function element(selector: string): HTMLElement {
	const found = document.querySelector<HTMLElement>(selector);
	if (!found) throw new Error(`No element for ${selector}`);
	return found;
}

describe('props whose names appear after the mount', () => {
	for (const [part, selector] of Object.entries(PARTS)) {
		it(`${part} applies them, follows their value, and removes them`, async () => {
			const onfocus = vi.fn();
			const screen = render(LatePropsTest);
			const node = element(selector);

			expect(node.hasAttribute('title')).toBe(false);

			await screen.rerender({
				extra: { title: 'Late', 'data-late': 'yes', 'aria-describedby': 'hint', onfocus }
			});
			// The same element: the part does not mount again.
			expect(element(selector)).toBe(node);
			expect(node.getAttribute('title')).toBe('Late');
			expect(node.getAttribute('data-late')).toBe('yes');
			expect(node.getAttribute('aria-describedby')).toBe('hint');
			node.dispatchEvent(new FocusEvent('focus'));
			expect(onfocus).toHaveBeenCalledTimes(1);

			await screen.rerender({ extra: { title: 'Later', onfocus } });
			expect(node.getAttribute('title')).toBe('Later');
			expect(node.hasAttribute('data-late')).toBe(false);
			expect(node.hasAttribute('aria-describedby')).toBe(false);

			await screen.rerender({ extra: {} });
			expect(node.hasAttribute('title')).toBe(false);
			node.dispatchEvent(new FocusEvent('focus'));
			expect(onfocus).toHaveBeenCalledTimes(1);
			// What the part renders itself is still there.
			expect(node.hasAttribute('data-late-props')).toBe(false);
		});
	}

	it('keeps the attributes that the trigger copy names, when they come and go', async () => {
		const screen = render(LatePropsTest);
		const node = element('#trigger button');
		expect(node.getAttribute('aria-expanded')).toBe('false');

		await screen.rerender({ extra: { 'aria-haspopup': 'dialog', 'aria-expanded': true } });
		expect(node.getAttribute('aria-haspopup')).toBe('dialog');
		expect(node.getAttribute('aria-expanded')).toBe('true');

		await screen.rerender({ extra: {} });
		expect(node.hasAttribute('aria-haspopup')).toBe(false);
		expect(node.getAttribute('aria-expanded')).toBe('false');
	});
});
