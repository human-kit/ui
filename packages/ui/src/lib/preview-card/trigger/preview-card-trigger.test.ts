import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { card, restCursor, shownName, tabTo, trigger } from '../../test-utils/preview-card.js';
import PreviewCardTest from '../root/preview-card-test.svelte';
import { PreviewCardTrigger } from '../index.js';

restCursor();

it('is a link, and points at the card only while it is open', async () => {
	await render(PreviewCardTest, { delay: 0 });
	const link = trigger('ada');
	expect(link.tagName).toBe('A');
	expect(link.dataset.state).toBe('closed');
	expect(link.hasAttribute('aria-details')).toBe(false);
	await userEvent.hover(link);
	await expect.poll(shownName).toBe('Ada');
	expect(link.dataset.state).toBe('open');
	expect(link.getAttribute('aria-details')).toBe(card()!.id);
	expect(card()!.getAttribute('aria-labelledby')).toBe(link.id);
	expect(trigger('grace').hasAttribute('aria-details')).toBe(false);
});

it('follows the link with Enter, and closes the card', async () => {
	const onLink = vi.fn();
	await render(PreviewCardTest, { delay: 0, onLink });
	document.querySelector('button')!.focus();
	await tabTo(trigger('ada'));
	await expect.poll(shownName).toBe('Ada');
	await userEvent.keyboard('{Enter}');
	expect(onLink).toHaveBeenCalledOnce();
	await expect.poll(card).toBeNull();
});

it('throws outside a root', async () => {
	await expect(render(PreviewCardTrigger)).rejects.toThrow(
		'PreviewCard.Trigger must be used inside a PreviewCard.Root'
	);
});
