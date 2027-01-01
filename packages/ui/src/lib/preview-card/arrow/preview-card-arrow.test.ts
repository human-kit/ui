import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { card, restCursor, trigger } from '../../test-utils/preview-card.js';
import PreviewCardTest from '../root/preview-card-test.svelte';

restCursor();

it('points at the middle of the link', async () => {
	await render(PreviewCardTest, { defaultOpen: true });
	const arrow = () => card()?.querySelector<HTMLElement>('[data-preview-card-arrow]');
	await expect.poll(() => arrow()?.style.left).toBeTruthy();
	expect(arrow()!.getAttribute('aria-hidden')).toBe('true');
	const link = trigger('ada').getBoundingClientRect();
	const box = arrow()!.getBoundingClientRect();
	expect(box.left + box.width / 2).toBeGreaterThanOrEqual(link.left - 8);
	expect(box.left + box.width / 2).toBeLessThanOrEqual(link.right + 8);
});
