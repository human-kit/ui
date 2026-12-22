import { afterEach, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	isShown,
	link,
	middleOf,
	restCursor,
	trigger,
	viewport
} from '../../test-utils/navigation-menu.js';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';

restCursor();

const box = (element: Element) => element.getBoundingClientRect();
const inner = () => [viewport().clientWidth, viewport().clientHeight];

let styles: HTMLStyleElement | undefined;
afterEach(() => styles?.remove());

function addStyles(css: string) {
	styles = document.createElement('style');
	styles.textContent = css;
	document.head.append(styles);
}

it('has the size of the open panel, and goes from one to the next', async () => {
	render(NavigationMenuTest);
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
	render(NavigationMenuTest);
	await userEvent.click(trigger('Products'));
	await expect.poll(() => box(viewport()).top - box(trigger('Products')).bottom).toBeCloseTo(8, 0);
	expect(viewport().getAttribute('data-placement')).toBe('bottom');
	expect(box(viewport()).left).toBeGreaterThanOrEqual(0);
	expect(box(viewport()).right).toBeLessThanOrEqual(window.innerWidth);
	expect(viewport().style.getPropertyValue('--transform-origin')).not.toBe('');
});

it('stays in one place with anchor="list"', async () => {
	render(NavigationMenuTest, { props: { anchor: 'list', orientation: 'vertical' } });
	await userEvent.click(trigger('Products'));
	await expect.poll(inner).toEqual([200, 160]);
	await expect.poll(() => box(viewport()).left).toBeGreaterThan(100);
	const { top } = box(viewport());
	await userEvent.click(trigger('Company'));
	await expect.poll(inner).toEqual([260, 100]);
	expect(box(viewport()).top).toBeCloseTo(top, 0);
});

it('gives the panels back when it goes away', async () => {
	const screen = render(NavigationMenuTest, { defaultValue: 'products' });
	await expect.poll(inner).toEqual([200, 160]);
	await screen.rerender({ viewport: false });
	await expect.poll(() => link('Phones').closest('li')).toBe(trigger('Products').closest('li'));
	expect(isShown(link('Phones'))).toBe(true);
	await screen.rerender({ viewport: true });
	await expect.poll(() => viewport().contains(link('Phones'))).toBe(true);
	await expect.poll(inner).toEqual([200, 160]);
});

it('follows a panel that changes its size', async () => {
	render(NavigationMenuTest, { defaultValue: 'products' });
	await expect.poll(inner).toEqual([200, 160]);
	link('Phones').parentElement!.style.height = '220px';
	await expect.poll(inner).toEqual([200, 220]);
});

it('runs a transition between two panels, and none when it opens', async () => {
	addStyles('[data-navigation-menu-viewport] { transition: width 400ms linear; }');
	render(NavigationMenuTest);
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
	render(NavigationMenuTest);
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
	render(NavigationMenuTest, { orientation: 'vertical' });
	await userEvent.click(trigger('Products'));
	await expect.poll(inner).toEqual([200, 160]);
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => isShown(viewport())).toBe(false);
	await userEvent.click(trigger('Company'));
	await expect.poll(inner).toEqual([260, 100]);
	expect(middleOf(viewport()).x).toBeGreaterThan(middleOf(trigger('Company')).x);
});
