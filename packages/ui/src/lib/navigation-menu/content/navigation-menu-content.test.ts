import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, userEvent } from 'vitest/browser';
import {
	focusedText,
	isShown,
	link,
	panelOf,
	restCursor,
	tabTo,
	trigger,
	viewport
} from '../../test-utils/navigation-menu.js';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';

restCursor();

const box = (element: Element) => element.getBoundingClientRect();
/** A position is on a full pixel of the screen, thus a distance can be half a pixel off. */
const PIXEL = 0.6;
const contents = () => document.querySelectorAll('[data-navigation-menu-content]');

it('stays in the page while it is closed, out of view and out of the tab order', async () => {
	await render(NavigationMenuTest);
	expect(contents().length).toBe(2);
	const panel = contents()[0] as HTMLElement;
	expect(isShown(panel)).toBe(false);
	link('Phones').focus();
	expect(document.activeElement).toBe(document.body);
	await userEvent.click(trigger('Products'));
	await expect.poll(() => isShown(panel)).toBe(true);
	expect(panel.inert).toBe(false);
	expect(panel.hidden).toBe(false);
});

it('can show its links with CSS when there is no JavaScript', async () => {
	const page = document.createElement('div');
	page.innerHTML = await commands.renderOnServer(
		'src/lib/navigation-menu/root/navigation-menu-test.svelte',
		{}
	);
	const styles = document.createElement('style');
	styles.textContent =
		'[data-navigation-menu-item]:hover [data-navigation-menu-content] { display: block !important }';
	page.append(styles);
	document.body.append(page);
	try {
		await userEvent.hover(trigger('Products'));
		expect(isShown(link('Phones'))).toBe(true);
		link('Phones').focus();
		expect(focusedText()).toBe('Phones');
	} finally {
		page.remove();
	}
});

it('is inert, and tells about the switch, while it goes out', async () => {
	const styles = document.createElement('style');
	styles.textContent =
		'@keyframes nm-fade { to { opacity: 0 } } ' +
		'[data-navigation-menu-content][data-exiting] { animation: nm-fade 300ms; }';
	document.head.append(styles);
	try {
		await render(NavigationMenuTest);
		const [products, company] = contents() as NodeListOf<HTMLElement>;
		await userEvent.click(trigger('Products'));
		await expect.poll(() => isShown(products)).toBe(true);
		// Not from the closed state.
		expect(products.hasAttribute('data-switching')).toBe(false);
		trigger('Company').click();
		await expect.poll(() => products.getAttribute('data-exiting')).toBe('true');
		expect(products.inert).toBe(true);
		expect(products.getAttribute('data-switching')).toBe('true');
		await expect.poll(() => products.hasAttribute('data-switching')).toBe(false);
		expect(isShown(products)).toBe(false);
		expect(company.getAttribute('data-switching')).toBe('true');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => company.getAttribute('data-exiting')).toBe('true');
		expect(company.hasAttribute('data-switching')).toBe(false);
	} finally {
		styles.remove();
	}
});

it('mounts only when it opens with forceMount={false}', async () => {
	await render(NavigationMenuTest, { forceMount: false });
	expect(contents().length).toBe(0);
	await userEvent.click(trigger('Products'));
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	expect(viewport().contains(link('Phones'))).toBe(true);
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => contents().length).toBe(0);
});

it('goes under its trigger without a viewport', async () => {
	await render(NavigationMenuTest, { viewport: false, defaultValue: 'company' });
	const under = () => box(panelOf('Company')!).top - box(trigger('Company')).bottom;
	await expect.poll(() => Math.abs(under() - 8)).toBeLessThan(PIXEL);
	const panel = panelOf('Company')!;
	expect(panel.getAttribute('data-placement')).toBe('bottom');
	expect(panel.closest('li')).toBe(trigger('Company').closest('li'));
	trigger('Company').focus();
	await tabTo(link('About'));
	expect(focusedText()).toBe('About');
});

it('goes at the side of its trigger in a vertical menu, on the correct side', async () => {
	const screen = await render(NavigationMenuTest, {
		viewport: false,
		orientation: 'vertical',
		defaultValue: 'products'
	});
	await expect
		.poll(() => Math.abs(box(panelOf('Products')!).left - box(trigger('Products')).right - 8))
		.toBeLessThan(PIXEL);
	screen.unmount();
	await render(NavigationMenuTest, {
		viewport: false,
		orientation: 'vertical',
		defaultValue: 'products',
		dir: 'rtl'
	});
	await expect
		.poll(() => Math.abs(box(trigger('Products')).left - box(panelOf('Products')!).right - 8))
		.toBeLessThan(PIXEL);
});

it('renders in place with positioning={false}, also with a viewport', async () => {
	await render(NavigationMenuTest, { positioning: false, defaultValue: 'products' });
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	const panel = panelOf('Products')!;
	expect(viewport().contains(panel)).toBe(false);
	expect(getComputedStyle(panel).position).toBe('static');
});

it('shows the direction of the move', async () => {
	await render(NavigationMenuTest);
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

it('comes in from its start state, with a transition', async () => {
	const styles = document.createElement('style');
	styles.textContent =
		'[data-navigation-menu-content] { transition: opacity 200ms linear; } ' +
		'[data-navigation-menu-content]:is([data-starting-style], [data-ending-style]) { opacity: 0; }';
	document.head.append(styles);
	try {
		await render(NavigationMenuTest);
		const panels = [...contents()] as HTMLElement[];
		for (const [name, panel] of [
			['Products', panels[0]],
			['Company', panels[1]]
		] as const) {
			const seen: number[] = [];
			trigger(name).click();
			await expect
				.poll(() => {
					if (isShown(panel)) seen.push(Number(getComputedStyle(panel).opacity));
					return isShown(panel) && !panel.hasAttribute('data-entering');
				})
				.toBe(true);
			expect(panel.hasAttribute('data-starting-style')).toBe(false);
			expect(Number(getComputedStyle(panel).opacity)).toBe(1);
			expect(seen[0]).toBeLessThan(0.9);
			expect(seen).toEqual([...seen].sort((a, b) => a - b));
		}
	} finally {
		styles.remove();
	}
});

it('has no enter when it is open from the start', async () => {
	await render(NavigationMenuTest, { defaultValue: 'products' });
	const panel = panelOf('Products')!;
	for (const part of [panel, viewport()]) {
		expect(part.hasAttribute('data-starting-style')).toBe(false);
		expect(part.hasAttribute('data-entering')).toBe(false);
	}
	await expect.poll(() => isShown(panel)).toBe(true);
});
