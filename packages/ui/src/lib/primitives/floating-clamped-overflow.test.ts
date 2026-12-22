import { afterEach, describe, expect, it } from 'vitest';
import { floating } from './floating.js';

// A panel that has less room than its content. The `size` step limits its height to the room, and
// the content that does not fit must scroll inside the panel, not spill out of it over the anchor.

function setup(panelStyle = '') {
	const anchor = document.createElement('button');
	anchor.style.cssText = `position:fixed;left:100px;top:${Math.round(window.innerHeight / 2)}px;width:60px;height:30px;padding:0;border:0;`;
	const panel = document.createElement('div');
	panel.style.cssText = `position:fixed;width:120px;${panelStyle}`;
	const content = document.createElement('div');
	panel.append(content);
	document.body.append(anchor, panel);
	const action = floating(panel, { anchor, placement: 'bottom' });
	return { anchor, panel, content, action };
}

const overflowY = (element: Element) => getComputedStyle(element).overflowY;

describe('floating: a panel with less room than its content', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('scrolls the content inside the panel', async () => {
		const { panel, content, action } = setup();
		// Taller than the room on either side of the anchor.
		content.style.height = `${window.innerHeight * 2}px`;

		await expect.poll(() => panel.style.maxHeight).not.toBe('');
		await expect.poll(() => overflowY(panel)).toBe('auto');
		expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
		expect(panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
		action?.destroy?.();
	});

	it('leaves a panel that fits as it is, and gives the scroll back when the content shrinks', async () => {
		const { panel, content, action } = setup();
		content.style.height = '40px';
		await expect.poll(() => panel.style.left).not.toBe('');
		expect(panel.style.overflowY).toBe('');

		content.style.height = `${window.innerHeight * 2}px`;
		await expect.poll(() => panel.style.overflowY).toBe('auto');

		content.style.height = '40px';
		await expect.poll(() => panel.style.overflowY).toBe('');
		action?.destroy?.();
	});

	it('keeps the overflow that the panel has', async () => {
		const { panel, content, action } = setup('overflow:hidden;');
		content.style.height = `${window.innerHeight * 2}px`;

		await expect.poll(() => panel.style.maxHeight).not.toBe('');
		await new Promise((resolve) => setTimeout(resolve, 60));
		expect(panel.style.overflowY).toBe('hidden');
		action?.destroy?.();
	});
});
