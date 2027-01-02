// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ServerShapeTest from './server-shape-test.svelte';

const html = (props: { round?: boolean; width?: number; plot?: Record<string, unknown> } = {}) =>
	render(ServerShapeTest, { props }).body;
/** How CSS takes the drawing to the box, and the `viewBox` and the ratio of the SVG. */
const shape = (body: string) => {
	const svg = /<svg[^>]*>/.exec(body)![0];
	const of = (name: string) => new RegExp(` ${name}="([^"]*)"`).exec(svg)?.[1];
	return [of('data-fluid'), of('viewBox'), of('preserveAspectRatio')];
};
const count = (body: string, text: string) => body.split(text).length - 1;

describe('The shape of a chart from a server', () => {
	it('stretches the default width between the margins, as the measure does', () => {
		expect(shape(html())).toEqual(['stretch', undefined, undefined]);
	});

	it('keeps a circle round: its square moves to the middle of the box', () => {
		const body = html({ round: true });
		expect(shape(body)).toEqual(['fit', undefined, undefined]);
		// The square of the circle, in the middle of a drawing of 320 by 300.
		expect(body).toMatch(/--hk-chart-across:(\d+)px;--hk-chart-tallest:[\d.]+;--hk-chart-cx:160px/);
	});

	it('writes nothing when the width is known', () => {
		expect(shape(html({ width: 500 }))).toEqual([undefined, '0 0 500 300', undefined]);
		expect(shape(html({ width: 500, round: true }))).toEqual([undefined, '0 0 500 300', undefined]);
	});

	it('keeps the value of the consumer', () => {
		const plot = { preserveAspectRatio: 'xMinYMid' };
		const all = [undefined, '0 0 320 300', 'xMinYMid'];
		expect(shape(html({ plot }))).toEqual(all);
		expect(shape(html({ plot, round: true }))).toEqual(all);
	});

	it('renders each part of a round chart one time, with the ids of the browser', () => {
		const body = html({ round: true });
		expect(count(body, 'data-plot')).toBe(1);
		expect(body).toMatch(/id="chart-[^"]*-m0-0-1"/);
		expect(body).not.toMatch(/id="chart-[^"]*-m1-/);
		// The second render does not add the rule and the slices again.
		expect(count(body, 'Target')).toBe(count(html({ round: true, width: 640 }), 'Target'));
		expect(count(body, '<tr')).toBe(count(html({ round: true, width: 640 }), '<tr'));
	});
});
