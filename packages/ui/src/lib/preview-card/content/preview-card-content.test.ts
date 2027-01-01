import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { nextFrame } from '../../test-utils/motion-frames.js';
import { card, point, restCursor, shownName, trigger } from '../../test-utils/preview-card.js';
import PreviewCardTest from '../root/preview-card-test.svelte';
import PreviewCardPairTest from './preview-card-pair-test.svelte';

const rest = restCursor();

const box = (element: Element) => element.getBoundingClientRect();
/** A position is on a full pixel of the screen, thus a distance can be half a pixel off. */
const PIXEL = 0.6;

let styles: HTMLStyleElement | undefined;
afterEach(() => styles?.remove());

it('goes under the link, or where you put it', async () => {
	const screen = await render(PreviewCardTest, { defaultOpen: true });
	await expect
		.poll(() => (card() ? Math.abs(box(card()!).top - box(trigger('ada')).bottom - 8) : Infinity))
		.toBeLessThan(PIXEL);
	expect(card()!.dataset.placement).toBe('bottom');
	await screen.rerender({ placement: 'top', offset: 20 });
	await expect.poll(() => card()!.dataset.placement).toBe('top');
	await expect
		.poll(() => Math.abs(box(trigger('ada')).top - box(card()!).bottom - 20))
		.toBeLessThan(PIXEL);
});

it('goes against the line of the link that the pointer is on', async () => {
	await render(PreviewCardTest, { delay: 0, longLink: true });
	const link = trigger('ada');
	const [first, second] = link.getClientRects();
	expect(second.top).toBeGreaterThan(first.top);
	point(link, 'pointerenter', { x: first.left + 5, y: first.top + 3 });
	await expect.poll(shownName).toBe('Ada');
	await expect.poll(() => Math.abs(box(card()!).top - first.bottom - 8)).toBeLessThan(PIXEL);
});

it('stays in the page through the exit animation', async () => {
	styles = document.createElement('style');
	styles.textContent =
		'@keyframes pc-out { to { opacity: 0 } } .pc[data-exiting] { animation: pc-out 300ms; }';
	document.head.append(styles);
	await render(PreviewCardTest, { delay: 0, closeDelay: 0, cardClass: 'pc' });
	await userEvent.hover(trigger('ada'));
	await expect.poll(shownName).toBe('Ada');
	await userEvent.hover(rest());
	await expect.poll(() => card()?.dataset.exiting).toBe('true');
	expect(card()!.inert).toBe(true);
	expect(card()!.querySelector('strong')!.textContent).toBe('Ada');
	await expect.poll(card).toBeNull();
});

it('tells that the open card went to a different link', async () => {
	await render(PreviewCardTest, { delay: 0, closeDelay: 0 });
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

describe('a transition', () => {
	const named = (name: string) => document.querySelector<HTMLElement>(`[data-name="${name}"]`);
	const link = (name: string) => document.querySelector<HTMLElement>(`a[href="#${name}"]`)!;
	const has = (element: Element | null, name: string) => element!.hasAttribute(`data-${name}`);

	beforeEach(() => {
		styles = document.createElement('style');
		styles.textContent = `
			.fade { transition: opacity 300ms linear; }
			.fade[data-starting-style], .fade[data-ending-style] { opacity: 0; }
			.fade[data-instant] { transition: none; }`;
		document.head.append(styles);
	});

	it('starts from data-starting-style, and goes to data-ending-style', async () => {
		await render(PreviewCardPairTest);
		await userEvent.hover(link('Ada'));
		await expect.poll(() => named('Ada')).not.toBeNull();
		await expect.poll(() => has(named('Ada'), 'starting-style')).toBe(false);
		expect(Number(getComputedStyle(named('Ada')!).opacity)).toBeLessThan(1);
		await expect.poll(() => getComputedStyle(named('Ada')!).opacity).toBe('1');
		expect(has(named('Ada'), 'instant')).toBe(false);

		await userEvent.hover(rest());
		await expect.poll(() => named('Ada')?.hasAttribute('data-ending-style')).toBe(true);
		expect(has(named('Ada'), 'instant')).toBe(false);
		await expect.poll(() => named('Ada')).toBeNull();
	});

	it('is off when one card takes the place of another one', async () => {
		await render(PreviewCardPairTest, { closeDelay: 500 });
		await userEvent.hover(link('Ada'));
		await expect.poll(() => named('Ada') && getComputedStyle(named('Ada')!).opacity).toBe('1');
		await userEvent.hover(rest());
		point(link('Grace'), 'pointerenter', { x: 1, y: 1 });
		await tick();
		await nextFrame();
		await tick();
		expect(named('Ada')).toBeNull();
		expect(has(named('Grace'), 'instant')).toBe(true);
		expect(getComputedStyle(named('Grace')!).opacity).toBe('1');
		// The last card goes out with its motion.
		await userEvent.keyboard('{Escape}');
		await tick();
		expect(has(named('Grace'), 'instant')).toBe(false);
		expect(has(named('Grace'), 'ending-style')).toBe(true);
	});

	it('is off for what is left of the exit of the card before it', async () => {
		await render(PreviewCardPairTest);
		await userEvent.hover(link('Ada'));
		await expect.poll(() => named('Ada') && getComputedStyle(named('Ada')!).opacity).toBe('1');
		await userEvent.keyboard('{Escape}');
		await nextFrame();
		expect(has(named('Ada'), 'ending-style')).toBe(true);
		point(link('Grace'), 'pointerenter', { x: 1, y: 1 });
		await tick();
		await nextFrame();
		await tick();
		expect(named('Ada')).toBeNull();
		expect(getComputedStyle(named('Grace')!).opacity).toBe('1');
	});
});
