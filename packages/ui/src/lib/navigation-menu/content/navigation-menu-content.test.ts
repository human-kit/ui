import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	focusedText,
	isShown,
	link,
	panelOf,
	restCursor,
	trigger,
	viewport
} from '../../test-utils/navigation-menu.js';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';

restCursor();

const box = (element: Element) => element.getBoundingClientRect();
const contents = () => document.querySelectorAll('[data-navigation-menu-content]');

it('stays in the page while it is closed, out of view and out of the tab order', async () => {
	render(NavigationMenuTest);
	expect(contents().length).toBe(2);
	const panel = contents()[0] as HTMLElement;
	expect(isShown(panel)).toBe(false);
	expect(panel.inert).toBe(true);
	await userEvent.click(trigger('Products'));
	await expect.poll(() => isShown(panel)).toBe(true);
	expect(panel.inert).toBe(false);
	expect(panel.hidden).toBe(false);
});

it('mounts only when it opens with forceMount={false}', async () => {
	render(NavigationMenuTest, { forceMount: false });
	expect(contents().length).toBe(0);
	await userEvent.click(trigger('Products'));
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	expect(viewport().contains(link('Phones'))).toBe(true);
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => contents().length).toBe(0);
});

it('goes under its trigger without a viewport', async () => {
	render(NavigationMenuTest, { viewport: false, defaultValue: 'company' });
	const under = () => box(panelOf('Company')!).top - box(trigger('Company')).bottom;
	await expect.poll(under).toBeCloseTo(8, 0);
	const panel = panelOf('Company')!;
	expect(panel.getAttribute('data-placement')).toBe('bottom');
	expect(panel.closest('li')).toBe(trigger('Company').closest('li'));
	trigger('Company').focus();
	await userEvent.keyboard('{Tab}');
	expect(focusedText()).toBe('About');
});

it('goes at the side of its trigger in a vertical menu, on the correct side', async () => {
	const screen = render(NavigationMenuTest, {
		viewport: false,
		orientation: 'vertical',
		defaultValue: 'products'
	});
	await expect
		.poll(() => box(panelOf('Products')!).left - box(trigger('Products')).right)
		.toBeCloseTo(8, 0);
	screen.unmount();
	render(NavigationMenuTest, {
		viewport: false,
		orientation: 'vertical',
		defaultValue: 'products',
		dir: 'rtl'
	});
	await expect
		.poll(() => box(trigger('Products')).left - box(panelOf('Products')!).right)
		.toBeCloseTo(8, 0);
});

it('renders in place with positioning={false}, also with a viewport', async () => {
	render(NavigationMenuTest, { positioning: false, defaultValue: 'products' });
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	const panel = panelOf('Products')!;
	expect(viewport().contains(panel)).toBe(false);
	expect(getComputedStyle(panel).position).toBe('static');
});

it('shows the direction of the move', async () => {
	render(NavigationMenuTest);
	await userEvent.click(trigger('Products'));
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	expect(panelOf('Products')!.hasAttribute('data-activation-direction')).toBe(false);
	await userEvent.click(trigger('Company'));
	await expect
		.poll(() => panelOf('Company')?.getAttribute('data-activation-direction'))
		.toBe('right');
	await userEvent.click(trigger('Products'));
	await expect
		.poll(() => panelOf('Products')?.getAttribute('data-activation-direction'))
		.toBe('left');
});
