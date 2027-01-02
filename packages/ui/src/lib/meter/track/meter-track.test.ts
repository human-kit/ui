import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MeterTest from '../root/meter-test.svelte';

it('Meter.Track holds the indicator, and keeps the style of the consumer', async () => {
	await render(MeterTest, { orientation: 'vertical' });
	const track = document.querySelector<HTMLElement>('[data-testid="track"]')!;
	expect(getComputedStyle(track).position).toBe('relative');
	expect(getComputedStyle(track).overflow).toBe('hidden');
	expect(track.style.width).toBe('200px');
	expect(track.getAttribute('data-orientation')).toBe('vertical');
});
