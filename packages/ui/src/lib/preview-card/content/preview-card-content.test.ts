import { afterEach, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { card, point, restCursor, shownName, trigger } from '../../test-utils/preview-card.js';
import PreviewCardTest from '../root/preview-card-test.svelte';

const rest = restCursor();

const box = (element: Element) => element.getBoundingClientRect();

let styles: HTMLStyleElement | undefined;
afterEach(() => styles?.remove());

it('goes under the link, or where you put it', async () => {
	const screen = render(PreviewCardTest, { defaultOpen: true });
	await expect
		.poll(() => card() && box(card()!).top - box(trigger('ada')).bottom)
		.toBeCloseTo(8, 0);
	expect(card()!.dataset.placement).toBe('bottom');
	await screen.rerender({ placement: 'top', offset: 20 });
	await expect.poll(() => card()!.dataset.placement).toBe('top');
	await expect.poll(() => box(trigger('ada')).top - box(card()!).bottom).toBeCloseTo(20, 0);
});

it('goes against the line of the link that the pointer is on', async () => {
	render(PreviewCardTest, { delay: 0, longLink: true });
	const link = trigger('ada');
	const [first, second] = link.getClientRects();
	expect(second.top).toBeGreaterThan(first.top);
	point(link, 'pointerenter', { x: first.left + 5, y: first.top + 3 });
	await expect.poll(shownName).toBe('Ada');
	await expect.poll(() => box(card()!).top - first.bottom).toBeCloseTo(8, 0);
});

it('stays in the page through the exit animation', async () => {
	styles = document.createElement('style');
	styles.textContent =
		'@keyframes pc-out { to { opacity: 0 } } .pc[data-exiting] { animation: pc-out 300ms; }';
	document.head.append(styles);
	render(PreviewCardTest, { delay: 0, closeDelay: 0, cardClass: 'pc' });
	await userEvent.hover(trigger('ada'));
	await expect.poll(shownName).toBe('Ada');
	await userEvent.hover(rest());
	await expect.poll(() => card()?.dataset.exiting).toBe('true');
	expect(card()!.inert).toBe(true);
	expect(card()!.querySelector('strong')!.textContent).toBe('Ada');
	await expect.poll(card).toBeNull();
});

it('tells that the open card went to a different link', async () => {
	render(PreviewCardTest, { delay: 0, closeDelay: 0 });
	const isSwitching = () => card()?.hasAttribute('data-switching');
	await userEvent.hover(trigger('ada'));
	await expect.poll(shownName).toBe('Ada');
	expect(isSwitching()).toBe(false);
	const first = card();
	await userEvent.hover(trigger('grace'));
	await expect.poll(shownName).toBe('Grace');
	expect(card()).toBe(first);
	expect(card()!.dataset.switching).toBe('true');
	await userEvent.keyboard('{Escape}');
	await expect.poll(card).toBeNull();
	// The next open is not a move.
	await userEvent.hover(trigger('ada'));
	await expect.poll(shownName).toBe('Ada');
	expect(isSwitching()).toBe(false);
});
