import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MeterTest from '../root/meter-test.svelte';

const segment = (index: number) =>
	document.querySelector<HTMLElement>(`[data-testid="segment-${index}"]`)!;
const states = () =>
	[0, 1, 2, 3].map((index) =>
		segment(index).hasAttribute('data-filled')
			? 'filled'
			: segment(index).hasAttribute('data-partial')
				? 'partial'
				: 'empty'
	);

describe('Meter.Segment', () => {
	it('is filled when the value reaches its end', async () => {
		const screen = await render(MeterTest, { value: 0, max: 4, segments: 4 });
		expect(states()).toEqual(['empty', 'empty', 'empty', 'empty']);
		await screen.rerender({ value: 2 });
		expect(states()).toEqual(['filled', 'filled', 'empty', 'empty']);
		await screen.rerender({ value: 4 });
		expect(states()).toEqual(['filled', 'filled', 'filled', 'filled']);
	});

	it('gives the part of it that is filled as a CSS variable', async () => {
		const screen = await render(MeterTest, { value: 1.25, max: 4, segments: 4 });
		expect(states()).toEqual(['filled', 'partial', 'empty', 'empty']);
		expect(segment(1).style.getPropertyValue('--meter-segment-percent')).toBe('25%');
		await screen.rerender({ value: 1.5 });
		expect(segment(1).style.getPropertyValue('--meter-segment-percent')).toBe('50%');
	});

	it('has the status of the meter, and follows a new number of segments', async () => {
		const screen = await render(MeterTest, {
			value: 1,
			max: 4,
			low: 2,
			high: 3,
			optimum: 4,
			segments: 4
		});
		expect(segment(0).getAttribute('data-status')).toBe('critical');
		await screen.rerender({ value: 5, max: 5, segments: 5 });
		expect(segment(4).getAttribute('data-filled')).toBe('true');
		expect(segment(4).getAttribute('data-status')).toBe('optimum');
	});
});
