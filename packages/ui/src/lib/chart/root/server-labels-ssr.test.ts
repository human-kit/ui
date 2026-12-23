// @vitest-environment node

import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import ServerLabelsTest from './server-labels-test.svelte';

/** The place of the axis line at a side: across the axis. */
function place(body: string, side: string) {
	const [, x, y] = body.match(
		new RegExp(`data-axis="${side}"[^>]* transform="translate\\(([\\d.]+),([\\d.]+)\\)"`)
	)!;
	return side === 'left' ? Number(x) : 300 - Number(y);
}
const start = (props: ComponentProps<typeof ServerLabelsTest>) =>
	render(ServerLabelsTest, { props }).body;

describe('the space for the labels on a server', () => {
	it('comes from the texts of the ticks when a grid is first', () => {
		const short = start({ names: ['Go', 'C'] });
		const long = start({ names: ['TypeScript', 'Go'] });
		// 9 px for the tick, and 6.6 px for each of the 2 or 10 characters, as whole pixels.
		expect(place(short, 'left')).toBe(23);
		expect(place(long, 'left')).toBe(75);
		expect(place(long, 'bottom')).toBe(21);
		// The lines of the grid start where the axis is.
		expect(long).toMatch(/data-grid="y"[^]*?<line x1="75"/);
	});

	it('is the same when an axis is first', () => {
		const body = start({ names: ['TypeScript', 'Go'], grid: false });
		expect(place(body, 'left')).toBe(75);
		expect(place(body, 'bottom')).toBe(21);
	});

	it('has space for the labels of the channels', () => {
		const body = start({ names: ['Go', 'C'], xLabel: 'Share', yLabel: 'Language' });
		expect(place(body, 'left')).toBe(49);
		expect(place(body, 'bottom')).toBe(47);
	});

	it('has the size of the ticks', () => {
		const body = start({ names: ['TypeScript', 'Go'], tickSize: 0 });
		expect(place(body, 'left')).toBe(69);
		expect(place(body, 'bottom')).toBe(15);
	});

	it('is the smallest one without a guide', () => {
		const body = start({ names: ['TypeScript', 'Go'], grid: false, axes: false });
		expect(body).not.toContain('data-axis');
		expect(body).toContain('<rect x="8"');
	});

	it('does not change a margin of the consumer', () => {
		const body = start({ names: ['TypeScript', 'Go'], margin: { left: 100 } });
		expect(place(body, 'left')).toBe(100);
		expect(place(body, 'bottom')).toBe(21);
	});

	it('is there without values', () => {
		const body = start({ names: [] });
		expect(place(body, 'left')).toBe(40);
		expect(place(body, 'bottom')).toBe(21);
	});
});
