import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { byTestId, measured } from '../../test-utils/scroll-area.js';
import ScrollAreaTest from '../root/scroll-area-test.svelte';

describe('ScrollArea.Corner', () => {
	it('fills the square between the scrollbars', async () => {
		await render(ScrollAreaTest, { orientation: 'both', width: 500 });
		await measured();
		const corner = byTestId('corner').getBoundingClientRect();
		expect(corner.top).toBe(byTestId('bar-y').getBoundingClientRect().bottom);
		expect(corner.left).toBe(byTestId('bar-x').getBoundingClientRect().right);
		expect(byTestId('corner').getAttribute('aria-hidden')).toBe('true');
	});

	it('has no size with one direction', async () => {
		await render(ScrollAreaTest);
		await measured();
		expect(byTestId('corner').offsetWidth).toBe(0);
		expect(byTestId('corner').offsetHeight).toBe(0);
	});

	it('is optional: the scrollbars leave the square free without it', async () => {
		await render(ScrollAreaTest, { orientation: 'both', width: 500, corner: false });
		await measured();
		expect(byTestId('bar-y').offsetHeight).toBe(90);
	});
});
