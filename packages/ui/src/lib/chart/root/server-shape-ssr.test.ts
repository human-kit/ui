// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ServerShapeTest from './server-shape-test.svelte';

const html = (props: { round?: boolean; width?: number; plot?: Record<string, unknown> } = {}) =>
	render(ServerShapeTest, { props }).body;
const shape = (body: string) => /<svg[^>]* preserveAspectRatio="([^"]*)"/.exec(body)?.[1];
const count = (body: string, text: string) => body.split(text).length - 1;

describe('The shape of a chart from a server', () => {
	it('stretches the default width to all of the box, as the measure does', () => {
		expect(shape(html())).toBe('none');
	});

	it('keeps a circle round', () => {
		expect(shape(html({ round: true }))).toBeUndefined();
	});

	it('writes nothing when the width is known', () => {
		expect(shape(html({ width: 500 }))).toBeUndefined();
		expect(shape(html({ width: 500, round: true }))).toBeUndefined();
	});

	it('keeps the value of the consumer', () => {
		const plot = { preserveAspectRatio: 'xMinYMid' };
		expect(shape(html({ plot }))).toBe('xMinYMid');
		expect(shape(html({ plot, round: true }))).toBe('xMinYMid');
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
