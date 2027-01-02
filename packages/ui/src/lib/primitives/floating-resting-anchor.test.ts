import { afterEach, describe, expect, it, vi } from 'vitest';
import { floating, type FloatingAnchor } from './floating.js';

// A trigger that sinks under the finger is smaller for a moment, and its panel must not move.

afterEach(() => (document.body.innerHTML = ''));

const HTML = '<button style="width: 120px; height: 40px; padding: 0; border: 0"></button>';

/** The anchor of `markup`, in a box at a fixed place. `style` is added to it. */
function anchorOf(style: string, { markup = HTML, around = '' } = {}) {
	document.body.innerHTML = `<div style="position: fixed; left: 200px; top: 200px; ${around}">${markup}</div>`;
	const anchor = document.body.firstElementChild!.firstElementChild as HTMLElement;
	anchor.style.cssText += `;${style}`;
	return anchor;
}

/** Where the panel of the anchor goes, and the size that it has for the anchor. */
async function place(anchor: FloatingAnchor) {
	const panel = document.createElement('div');
	panel.style.cssText = 'position: fixed; width: 60px; height: 30px';
	document.body.append(panel);
	const action = floating(panel, { anchor, placement: 'bottom-start' });
	await vi.waitFor(() => expect(panel.style.left).not.toBe(''));
	action.destroy();
	const size = (name: string) => parseFloat(panel.style.getPropertyValue(`--trigger-${name}`));
	return [parseFloat(panel.style.left), parseFloat(panel.style.top), size('width'), size('height')];
}

async function expectSame(style: string, rest: string, options?: Parameters<typeof anchorOf>[1]) {
	const expected = await place(anchorOf(rest, options));
	const actual = await place(anchorOf(style, options));
	// Half a pixel, and the snap to device pixels.
	actual.forEach((value, i) => expect(Math.abs(value - expected[i])).toBeLessThanOrEqual(0.6));
}

describe('The anchor of a floating panel is measured at rest', () => {
	it.each([
		['`scale`', 'scale: 0.8', ''],
		['`scale` on two axes', 'scale: 0.8 0.5', ''],
		['`transform: scale()`', 'transform: scale(0.8)', ''],
		['both at once', 'scale: 0.9; transform: scale(0.9)', ''],
		['a scale that grows it', 'scale: 1.5', ''],
		['another origin', 'scale: 0.8; transform-origin: left top', 'transform-origin: left top'],
		['a `translate`, which stays', 'translate: 40px 10px; scale: 0.8', 'translate: 40px 10px'],
		[
			'a translation of `transform`, which stays',
			'transform: translate(40px, 10px) scale(0.8)',
			'transform: translate(40px, 10px)'
		],
		['a turn, which stays', 'rotate: 90deg; scale: 0.8', 'rotate: 90deg'],
		[
			'a turn of `transform`, which stays',
			'transform: rotate(30deg) scale(0.8)',
			'transform: rotate(30deg)'
		]
	])('without its own scale: %s', async (_name, style, rest) => {
		await expectSame(style, rest);
	});

	it.each(['transform: scale(0.5)', 'scale: 0.5', 'rotate: 10deg'])(
		'with the %s of an ancestor',
		async (around) => {
			await expectSame('scale: 0.8', '', { around });
			const width = (await place(anchorOf('scale: 0.8', { around })))[2];
			if (around.includes('scale')) expect(width).toBeCloseTo(60, 1);
		}
	);

	it('keeps an inline box as drawn: a transform does not apply to it', async () => {
		const markup = '<a href="#top">A link in a line of text</a>';
		await expectSame('scale: 0.8', '', { markup });
	});

	it('keeps an SVG shape as drawn', async () => {
		const markup =
			'<svg width="100" height="100" style="display: block"><rect width="80" height="40" /></svg>';
		const svg = anchorOf('', { markup });
		const shape = svg.firstElementChild as unknown as HTMLElement;
		shape.style.scale = '0.5';
		const { width, height } = shape.getBoundingClientRect();
		expect((await place(shape)).slice(2)).toEqual([width, height]);
	});

	it('takes the rect of a virtual anchor as it is', async () => {
		const [left, top] = await place({ getBoundingClientRect: () => new DOMRect(100, 100, 40, 0) });
		expect([left, top]).toEqual([100, 108]);
	});
});
