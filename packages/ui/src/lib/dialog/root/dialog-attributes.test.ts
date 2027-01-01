import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DialogAttributesTest from './dialog-attributes-test.svelte';

function byTestId(id: string): HTMLElement {
	const element = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
	if (!element) throw new Error(`No element with data-testid="${id}"`);
	return element;
}

describe('Dialog attributes', () => {
	it('names and describes the content from its first render', async () => {
		await render(DialogAttributesTest);
		const content = byTestId('content');
		const title = byTestId('title');
		expect(title.tagName).toBe('H2');
		expect(title.id).not.toBe('');
		expect(title.className).toBe('heading');
		expect(title.hasAttribute('data-dialog-title')).toBe(true);
		expect(byTestId('description').id).toBe('custom-description');
		expect(content.getAttribute('role')).toBe('dialog');
		expect(content.getAttribute('aria-modal')).toBe('true');
		expect(content.getAttribute('aria-labelledby')).toBe(title.id);
		expect(content.getAttribute('aria-describedby')).toBe('custom-description');
		expect(content.className).toBe('panel');
		expect(content.dataset.state).toBe('open');
		expect(content.hasAttribute('inert')).toBe(false);
	});

	it('styles the overlay as a fixed backdrop under the content', async () => {
		await render(DialogAttributesTest);
		const overlay = byTestId('overlay');
		const content = byTestId('content');
		expect(overlay.className).toBe('backdrop');
		expect(overlay.hasAttribute('data-dialog-overlay')).toBe(true);
		expect(overlay.dataset.state).toBe('open');
		expect(overlay.style.position).toBe('fixed');
		const positioner = content.parentElement as HTMLElement;
		expect(Number(overlay.style.zIndex)).toBeLessThan(Number(positioner.style.zIndex));
	});

	it('lets a prop of the consumer win over an attribute of the part', async () => {
		const screen = await render(DialogAttributesTest);
		const content = byTestId('content');
		const title = byTestId('title');
		await screen.rerender({ labelledBy: 'other-name' });
		expect(content.getAttribute('aria-labelledby')).toBe('other-name');
		await screen.rerender({ labelledBy: undefined });
		expect(content.getAttribute('aria-labelledby')).toBe(title.id);
	});

	it('follows the props of the consumer that change, appear and go away', async () => {
		const screen = await render(DialogAttributesTest);
		await screen.rerender({ extra: true, contentClass: 'other' });
		for (const id of ['overlay', 'content', 'title']) {
			expect(byTestId(id).dataset.extra).toBe('yes');
		}
		expect(byTestId('content').className).toBe('other');
		await screen.rerender({ extra: false });
		for (const id of ['overlay', 'content', 'title']) {
			expect(byTestId(id).hasAttribute('data-extra')).toBe(false);
		}
	});
});
