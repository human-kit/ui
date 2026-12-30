import { afterEach, describe, expect, it } from 'vitest';
import { floating } from './floating.js';

// A panel that grows after its first position. The `size` step limits its height to the space
// of its side, and the next measure sees that limit. The flip must use the height that the
// content needs, and not the height that the limit leaves.

type Setup = { cap?: string; inner?: boolean; padded?: boolean };

function setup({ cap, inner, padded }: Setup = {}) {
	// The anchor has room for a short panel below it, and for a tall panel only above it.
	const anchor = document.createElement('button');
	anchor.style.cssText = `position:fixed;left:100px;top:${window.innerHeight - 150}px;width:60px;height:30px;padding:0;border:0;`;
	const panel = document.createElement('div');
	panel.style.cssText = `position:fixed;width:120px;${inner ? '' : 'overflow-y:auto;'}`;
	const content = document.createElement('div');
	content.style.cssText = 'height:40px;';
	// A part inside the panel is the one that scrolls, as in a list in a combobox.
	const scroller = inner ? document.createElement('div') : panel;
	if (inner) {
		scroller.style.cssText = `max-height:${cap ?? 'var(--available-height)'};overflow-y:auto;`;
		panel.append(scroller);
	}
	// The part is then shorter than the limit of the panel, as a list in a popover with padding.
	if (padded)
		panel.style.cssText += 'display:flex;flex-direction:column;padding:12px;box-sizing:border-box;';
	scroller.append(content);
	document.body.append(anchor, panel);
	const options = { anchor, placement: 'bottom' as const };
	const action = floating(panel, options);
	const settle = async () => {
		action?.update?.(options);
		await new Promise((resolve) => setTimeout(resolve, 60));
	};
	return { anchor, panel, content, scroller, action, settle };
}

const rect = (element: Element) => element.getBoundingClientRect();
const above = (panel: Element, anchor: Element) => rect(panel).bottom <= rect(anchor).top;
const below = (panel: Element, anchor: Element) => rect(panel).top >= rect(anchor).bottom;

describe('floating: a panel that grows after its first position', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	for (const inner of [false, true]) {
		const where = inner ? 'a part inside the panel scrolls' : 'the panel scrolls';

		it(`flips to the side that fits when ${where}`, async () => {
			const { anchor, panel, content, action, settle } = setup({ inner });
			await expect.poll(() => panel.style.left).not.toBe('');
			expect(below(panel, anchor)).toBe(true);

			content.style.height = '300px';
			await expect.poll(() => above(panel, anchor)).toBe(true);
			expect(rect(panel).height).toBe(300);

			// Nothing flips back: the next updates keep the place of the panel.
			const place = rect(panel).top;
			await settle();
			await settle();
			expect(above(panel, anchor)).toBe(true);
			expect(rect(panel).top).toBe(place);
			action?.destroy?.();
		});

		it(`picks the side with more room when the content fits on neither, and keeps it (${where})`, async () => {
			const { anchor, panel, content, action, settle } = setup({ inner });
			await expect.poll(() => panel.style.left).not.toBe('');

			content.style.height = '5000px';
			await expect.poll(() => above(panel, anchor)).toBe(true);
			const first = rect(panel);
			expect(first.top).toBeGreaterThanOrEqual(0);
			for (let step = 0; step < 4; step++) await settle();
			const last = rect(panel);
			expect(above(panel, anchor)).toBe(true);
			expect(last.top).toBe(first.top);
			expect(last.height).toBe(first.height);
			action?.destroy?.();
		});

		it(`goes back below the anchor when the content gets short again (${where})`, async () => {
			const { anchor, panel, content, action, settle } = setup({ inner });
			await expect.poll(() => panel.style.left).not.toBe('');
			content.style.height = '300px';
			await expect.poll(() => above(panel, anchor)).toBe(true);
			content.style.height = '40px';
			// An update that the test asks for: the observer of the size is not the subject here.
			await settle();
			await expect.poll(() => below(panel, anchor)).toBe(true);
			action?.destroy?.();
		});
	}

	it('flips to the side that fits when a part inside a panel with padding scrolls', async () => {
		const { anchor, panel, content, action, settle } = setup({ inner: true, padded: true });
		await expect.poll(() => panel.style.left).not.toBe('');
		expect(below(panel, anchor)).toBe(true);

		content.style.height = '300px';
		await expect.poll(() => above(panel, anchor)).toBe(true);
		await settle();
		expect(rect(panel).height).toBe(324);
		action?.destroy?.();
	});

	it('does not flip a panel that its own limit keeps small, and keeps its scroll', async () => {
		// The list has a limit of 100px, less than the space below the anchor.
		const { anchor, panel, content, scroller, action, settle } = setup({
			inner: true,
			cap: '100px'
		});
		await expect.poll(() => panel.style.left).not.toBe('');
		content.style.height = '3000px';
		await settle();
		expect(below(panel, anchor)).toBe(true);
		expect(rect(panel).height).toBe(100);

		scroller.scrollTop = 250;
		const place = rect(panel).top;
		await settle();
		await settle();
		expect(below(panel, anchor)).toBe(true);
		expect(rect(panel).top).toBe(place);
		expect(scroller.scrollTop).toBeCloseTo(250, 0);
		action?.destroy?.();
	});

	it('keeps the scroll of a list that the user scrolled, and does not move the panel', async () => {
		const { anchor, panel, content, action, settle } = setup();
		await expect.poll(() => panel.style.left).not.toBe('');
		content.style.height = '5000px';
		await expect.poll(() => above(panel, anchor)).toBe(true);
		panel.scrollTop = 400;
		const place = rect(panel).top;
		await settle();
		await settle();
		expect(panel.scrollTop).toBeCloseTo(400, 0);
		expect(rect(panel).top).toBe(place);
		action?.destroy?.();
	});
});
