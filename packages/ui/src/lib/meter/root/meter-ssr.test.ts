// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import MeterTest from './meter-test.svelte';

const tag = (body: string, id: string) =>
	new RegExp(`<[a-z]+[^>]*data-testid="${id}"[^>]*>`).exec(body)?.[0] ?? '';

describe('Meter SSR', () => {
	it('renders the numbers, the status and the fill before hydration', () => {
		const props = { value: 95, low: 70, high: 90, optimum: 0 };
		const { body } = render(MeterTest, { props });
		const meter = tag(body, 'meter');
		expect(meter).toContain('role="meter"');
		expect(meter).toContain('aria-valuenow="95"');
		expect(meter).toContain('aria-valuetext="95%"');
		expect(meter).toContain('data-status="critical"');
		expect(meter).toContain('--meter-percent: 95%');
		expect(tag(body, 'indicator')).toContain('width: 95%');
		expect(body).toMatch(/data-testid="value"[^>]*>(<!--[^>]*-->)*95%/);
	});

	it('names the meter before hydration', () => {
		const names = (props: Record<string, unknown>) => {
			const { body } = render(MeterTest, { props });
			const read = (name: string, id: string) =>
				new RegExp(` ${name}="([^"]*)"`).exec(tag(body, id))?.[1];
			return [read('aria-labelledby', 'meter'), read('id', 'label')];
		};
		const [labelledBy, id] = names({});
		expect(id).toBeTruthy();
		expect(labelledBy).toBe(id);
		expect(names({ id: 'disk' })).toEqual(['disk-label', 'disk-label']);
		expect(names({ 'aria-labelledby': 'title' })[0]).toBe('title');
		expect(names({ label: null, 'aria-label': 'Disk' })[0]).toBe(undefined);
	});

	it('has no status without low, high and optimum', () => {
		expect(render(MeterTest, { props: {} }).body).not.toContain('data-status');
	});

	it('renders the segments', () => {
		const { body } = render(MeterTest, { props: { value: 1.5, max: 4, segments: 4 } });
		expect(tag(body, 'segment-0')).toContain('data-filled="true"');
		expect(tag(body, 'segment-1')).toContain('--meter-segment-percent: 50%');
	});
});
