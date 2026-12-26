import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

// A page on a screen has frames: a change of layout schedules a rendering update, and the
// observers of size report in it. A headless WebKit on Linux runs none for a change that paints
// nothing, and the report of the shrink of the content then never comes. A loop of frames makes
// the page what a person has in front of them.
let frames = false;
function keepFrames() {
	frames = true;
	const tick = () => {
		if (frames) requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
}

describe('floating: a panel with less room than its content', () => {
	beforeEach(keepFrames);
	afterEach(() => {
		frames = false;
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

	it('gives the scroll back each time that the content shrinks', async () => {
		const { panel, content, action } = setup();
		content.style.height = '40px';
		await expect.poll(() => panel.style.left).not.toBe('');

		for (let round = 0; round < 20; round++) {
			content.style.height = `${window.innerHeight * 2}px`;
			await expect.poll(() => panel.style.overflowY).toBe('auto');
			content.style.height = '40px';
			await expect.poll(() => panel.style.overflowY).toBe('');
		}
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

	// An arrow sits in the panel and sticks out of its box, over the anchor. It is not content:
	// it must not start a scroll for a panel that fits, and the content must not be cut by it.
	for (const placement of ['top', 'bottom'] as const) {
		it(`does not scroll a panel that fits when its arrow sticks out, placed ${placement}`, async () => {
			const anchor = document.createElement('button');
			anchor.style.cssText = `position:fixed;left:100px;top:${Math.round(window.innerHeight / 2)}px;width:60px;height:30px;padding:0;border:0;`;
			const panel = document.createElement('div');
			panel.style.cssText = 'position:fixed;width:120px;';
			const content = document.createElement('div');
			const arrow = document.createElement('div');
			// Out of the box on the side that faces the anchor: below a panel above its anchor,
			// and above a panel below its anchor.
			// A rule of a style sheet, because the step of the arrow writes `top` and `left` inline.
			const sheet = document.createElement('style');
			sheet.textContent = `[data-arrow]{position:absolute;width:10px;height:10px;}[data-arrow][data-placement=top]{bottom:-5px;}[data-arrow][data-placement=bottom]{top:-5px;}`;
			document.head.append(sheet);
			arrow.dataset.arrow = '';
			panel.append(content, arrow);
			document.body.append(anchor, panel);
			const action = floating(panel, { anchor, placement, arrow });
			content.style.height = '40px';
			await expect.poll(() => panel.style.getPropertyValue('--available-height')).not.toBe('');

			// The content takes all the room that the panel has, less 1 px.
			const room = parseFloat(panel.style.getPropertyValue('--available-height'));
			content.style.height = `${Math.ceil(room) - 1}px`;
			await new Promise((resolve) => setTimeout(resolve, 150));
			expect(panel.style.overflowY).toBe('');
			expect(getComputedStyle(panel).overflowY).toBe('visible');
			action?.destroy?.();
			sheet.remove();
		});
	}
});
