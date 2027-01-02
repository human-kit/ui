import { afterEach, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	isShown,
	link,
	middleOf,
	panelOf,
	restCursor,
	trigger,
	viewport
} from '../../test-utils/navigation-menu.js';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';

restCursor();

const box = (element: Element) => element.getBoundingClientRect();
/** A position is on a full pixel of the screen, thus a distance can be half a pixel off. */
const PIXEL = 0.6;
const inner = () => [viewport().clientWidth, viewport().clientHeight];

let styles: HTMLStyleElement | undefined;
afterEach(() => styles?.remove());

function addStyles(css: string) {
	styles = document.createElement('style');
	styles.textContent = css;
	document.head.append(styles);
}

it('has the size of the open panel, and goes from one to the next', async () => {
	await render(NavigationMenuTest);
	expect(isShown(viewport())).toBe(false);
	await userEvent.click(trigger('Products'));
	await expect.poll(inner).toEqual([200, 160]);
	expect(viewport().getAttribute('data-state')).toBe('open');
	const node = viewport();
	await userEvent.click(trigger('Company'));
	await expect.poll(inner).toEqual([260, 100]);
	expect(viewport()).toBe(node);
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => isShown(viewport())).toBe(false);
});

it('goes under the trigger, in the page', async () => {
	await render(NavigationMenuTest);
	await userEvent.click(trigger('Products'));
	await expect
		.poll(() => Math.abs(box(viewport()).top - box(trigger('Products')).bottom - 8))
		.toBeLessThan(PIXEL);
	expect(viewport().getAttribute('data-placement')).toBe('bottom');
	expect(box(viewport()).left).toBeGreaterThanOrEqual(0);
	expect(box(viewport()).right).toBeLessThanOrEqual(window.innerWidth);
	expect(viewport().style.getPropertyValue('--transform-origin')).not.toBe('');
});

it.each(['ltr', 'rtl'] as const)('stays in a box that clips it, in %s', async (dir) => {
	await render(NavigationMenuTest, { dir });
	const clip = trigger('Products').closest<HTMLElement>('div[dir]')!;
	clip.style.cssText += 'overflow:hidden;width:320px;height:300px;margin:0 140px;padding:40px 0';
	await userEvent.click(trigger('Products'));
	await expect.poll(inner).toEqual([200, 160]);
	await expect.poll(() => box(viewport()).left).toBeGreaterThanOrEqual(box(clip).left);
	expect(box(viewport()).right).toBeLessThanOrEqual(box(clip).right);
	expect(parseFloat(viewport().style.getPropertyValue('--available-width'))).toBeLessThan(320);
});

it('stays in one place with anchor="list"', async () => {
	await render(NavigationMenuTest, { props: { anchor: 'list', orientation: 'vertical' } });
	await userEvent.click(trigger('Products'));
	await expect.poll(inner).toEqual([200, 160]);
	await expect.poll(() => box(viewport()).left).toBeGreaterThan(100);
	const { top } = box(viewport());
	await userEvent.click(trigger('Company'));
	await expect.poll(inner).toEqual([260, 100]);
	expect(box(viewport()).top).toBeCloseTo(top, 0);
});

it('puts its padding and its border around the panel', async () => {
	addStyles(
		'[data-navigation-menu-viewport] { padding: 10px 20px 30px 40px; border-width: 1px 2px 3px 4px !important; }'
	);
	await render(NavigationMenuTest, { props: { anchor: 'list', orientation: 'vertical' } });
	await userEvent.click(trigger('Products'));
	const size = () => [box(viewport()).width, box(viewport()).height];
	await expect.poll(size).toEqual([200 + 60 + 6, 160 + 40 + 4]);
	const panel = box(panelOf('Products')!);
	expect(panel.width).toBe(200);
	expect(panel.left - box(viewport()).left).toBeCloseTo(44, 0);
	expect(panel.top - box(viewport()).top).toBeCloseTo(11, 0);
});

it('counts its padding for its position', async () => {
	// The box must have room beside the trigger, or it stops at the edge of the page. The width of
	// the trigger comes from the font of the machine, thus the padding leaves room to spare.
	addStyles('[data-navigation-menu-viewport] { padding: 0 20px; }');
	await render(NavigationMenuTest, { props: { orientation: 'vertical', dir: 'rtl' } });
	await userEvent.click(trigger('Products'));
	await expect
		.poll(() => Math.abs(box(trigger('Products')).left - box(viewport()).right - 8))
		.toBeLessThan(PIXEL);
});

it('gives the panels back when it goes away', async () => {
	const screen = await render(NavigationMenuTest, { defaultValue: 'products' });
	await expect.poll(inner).toEqual([200, 160]);
	await screen.rerender({ viewport: false });
	await expect.poll(() => link('Phones').closest('li')).toBe(trigger('Products').closest('li'));
	expect(isShown(link('Phones'))).toBe(true);
	await screen.rerender({ viewport: true });
	await expect.poll(() => viewport().contains(link('Phones'))).toBe(true);
	await expect.poll(inner).toEqual([200, 160]);
});

it('follows a panel that changes its size', async () => {
	await render(NavigationMenuTest, { defaultValue: 'products' });
	await expect.poll(inner).toEqual([200, 160]);
	link('Phones').parentElement!.style.height = '220px';
	await expect.poll(inner).toEqual([200, 220]);
});

it('runs a transition between two panels, and none when it opens', async () => {
	addStyles('[data-navigation-menu-viewport] { transition: width 400ms linear; }');
	await render(NavigationMenuTest);
	await userEvent.click(trigger('Products'));
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	expect(viewport().clientWidth).toBe(200);
	expect(viewport().getAnimations().length).toBe(0);
	trigger('Company').click();
	await expect.poll(() => viewport().getAnimations().length).toBe(1);
	expect(viewport().clientWidth).toBeLessThan(260);
	await expect.poll(() => viewport().clientWidth).toBe(260);
});

it('keeps its content through the exit animation', async () => {
	addStyles(
		'@keyframes nm-out { to { opacity: 0 } } ' +
			'[data-navigation-menu-viewport][data-exiting] { animation: nm-out 300ms; }'
	);
	await render(NavigationMenuTest);
	await userEvent.click(trigger('Products'));
	await expect.poll(inner).toEqual([200, 160]);
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => viewport().getAttribute('data-exiting')).toBe('true');
	expect(isShown(link('Phones'))).toBe(true);
	expect(inner()).toEqual([200, 160]);
	await expect.poll(() => isShown(viewport())).toBe(false);
	expect(isShown(link('Phones'))).toBe(false);
});

it('opens next to a different trigger with no move from the old place', async () => {
	await render(NavigationMenuTest, { orientation: 'vertical' });
	await userEvent.click(trigger('Products'));
	await expect.poll(inner).toEqual([200, 160]);
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => isShown(viewport())).toBe(false);
	await userEvent.click(trigger('Company'));
	await expect.poll(inner).toEqual([260, 100]);
	expect(middleOf(viewport()).x).toBeGreaterThan(middleOf(trigger('Company')).x);
});

it('comes in from its start state each time, and goes out to its end state', async () => {
	addStyles(
		'[data-navigation-menu-viewport] { transition: opacity 200ms linear, left 200ms, width 200ms; } ' +
			'[data-navigation-menu-viewport]:is([data-starting-style], [data-ending-style]) { opacity: 0; }'
	);
	await render(NavigationMenuTest);
	const opacity = () => Number(getComputedStyle(viewport()).opacity);
	for (const name of ['Products', 'Company']) {
		trigger(name).click();
		await expect.poll(() => isShown(viewport())).toBe(true);
		expect(opacity()).toBeLessThan(0.9);
		// In its place from the first frame, at its full size.
		await expect.poll(() => viewport().getAnimations().length).toBe(1);
		await expect.poll(opacity).toBe(1);
		trigger(name).click();
		await expect.poll(opacity).toBeLessThan(0.9);
		await expect.poll(() => isShown(viewport())).toBe(false);
	}
});

it('gets its place in the same frame as its size', async () => {
	await render(NavigationMenuTest);
	const seen: string[] = [];
	const read = () => {
		const { left, width } = box(viewport());
		if (width > 2) seen.push(`${Math.round(left)} ${Math.round(width)}`);
	};
	/** Reads each frame after its layout, as the user sees it. */
	const watch = async (change: () => void) => {
		change();
		for (let frame = 0; frame < 8; frame++) {
			await new Promise((resolve) =>
				requestAnimationFrame(() => {
					const channel = new MessageChannel();
					channel.port1.onmessage = resolve;
					channel.port2.postMessage(0);
				})
			);
			read();
		}
		return [...new Set(seen.splice(0))];
	};
	const products = await watch(() => trigger('Products').click());
	expect(products.length).toBe(1);
	const company = await watch(() => trigger('Company').click());
	expect(company.filter((place) => !products.includes(place)).length).toBe(1);
	const wider = await watch(() => (panelOf('Company')!.style.width = '120px'));
	expect(wider.filter((place) => !company.includes(place)).length).toBe(1);
});

it.each([true, false])(
	'goes to the other side of a vertical menu when the direction changes, with a viewport: %s',
	async (shared) => {
		// There is room for the box on the two sides, thus only the direction decides.
		addStyles(
			'[data-navigation-menu-trigger] { width: 60px; } nav { margin: 0 130px; } ' +
				'[data-navigation-menu-content] { width: 80px !important; }'
		);
		const props = { orientation: 'vertical' as const, viewport: shared };
		const screen = await render(NavigationMenuTest, { props });
		await userEvent.click(trigger('Products'));
		const isAtTheLeft = () => box(panelOf('Products')!).left < box(trigger('Products')).left;
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		expect(isAtTheLeft()).toBe(false);
		await screen.rerender({ dir: 'rtl' });
		await expect.poll(isAtTheLeft).toBe(true);
	}
);
