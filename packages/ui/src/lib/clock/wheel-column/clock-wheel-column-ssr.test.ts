// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ClockTest from '../root/clock-root-test.svelte';

describe('Clock.WheelColumn SSR', () => {
	it('puts the selected item in the center, which the server cannot scroll to', () => {
		const { body } = render(ClockTest, { props: { defaultValue: '14:30' } });
		const items = body.match(/<div data-wheel-item[^>]*data-type="hour"[^>]*>/g) ?? [];
		expect(items).toHaveLength(24);
		// Each item goes up by the 14 items before the selected one, and by half of its height.
		expect(items.every((item) => item.includes('translate: 0 -1450%'))).toBe(true);
		expect(body).toMatch(/data-wheel-spacer="top" style="height: ?50%/);
	});
});
