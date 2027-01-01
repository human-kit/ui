import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MeterTest from '../root/meter-test.svelte';

const rect = (id: string) =>
	document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();

afterEach(() => (document.documentElement.dir = ''));

describe('Meter.Indicator', () => {
	it('fills the track from the start edge', async () => {
		await render(MeterTest, { value: 40 });
		expect(rect('indicator').left).toBe(rect('track').left);
		expect(rect('indicator').width).toBe(80);
		expect(rect('indicator').height).toBe(8);
		// An attribute of one part is not an own prop of another one.
		expect(document.querySelector('[data-testid="indicator"]')!.id).toBe('fill');
	});

	it('fills from the right on a right-to-left page', async () => {
		document.documentElement.dir = 'rtl';
		await render(MeterTest, { value: 40 });
		expect(rect('indicator').right).toBe(rect('track').right);
	});

	it('fills a vertical track from the bottom', async () => {
		await render(MeterTest, { value: 50, orientation: 'vertical' });
		expect(rect('indicator').bottom).toBe(rect('track').bottom);
		expect(rect('indicator').height).toBe(4);
		expect(rect('indicator').width).toBe(200);
	});
});
