import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	focusedText,
	isShown,
	link,
	middleOf,
	openNames,
	panelOf,
	point,
	restCursor,
	tabTo,
	trigger,
	viewport,
	wait
} from '../../test-utils/navigation-menu.js';
import type { NavigationMenuChangeDetails } from './context.svelte.js';
import NavigationMenuBindTest from './navigation-menu-bind-test.svelte';
import NavigationMenuTest from './navigation-menu-test.svelte';

const rest = restCursor();

/** The reasons of the changes, in order. */
function reasons(spy: ReturnType<typeof vi.fn>) {
	return spy.mock.calls.map(([, details]) => (details as NavigationMenuChangeDetails).reason);
}

describe('NavigationMenu semantics', () => {
	it('is a nav with a list, and not a menu', async () => {
		await render(NavigationMenuTest);
		const nav = document.querySelector('nav')!;
		expect(nav.getAttribute('aria-label')).toBe('Main');
		expect(nav.getAttribute('data-state')).toBe('closed');
		expect(nav.querySelectorAll('ul > li').length).toBe(3);
		expect(document.querySelector('[role^="menu"]')).toBeNull();
		expect(trigger('Products').getAttribute('aria-expanded')).toBe('false');
		expect(trigger('Products').hasAttribute('aria-controls')).toBe(false);

		await userEvent.click(trigger('Products'));
		await expect.poll(openNames).toEqual(['Products']);
		expect(nav.getAttribute('data-state')).toBe('open');
		expect(isShown(panelOf('Products'))).toBe(true);
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		expect(isShown(link('About'))).toBe(false);
		expect(await axeViolations()).toBe('');
	});

	it('holds a default value, and follows a bound value', async () => {
		const screen = await render(NavigationMenuTest, { defaultValue: 'company' });
		await expect.poll(openNames).toEqual(['Company']);
		await screen.rerender({ value: 'products' });
		await expect.poll(openNames).toEqual(['Products']);
		await screen.rerender({ value: null });
		await expect.poll(openNames).toEqual([]);
	});

	it('gives the value and the cause, and lets the consumer stop the change', async () => {
		const onChange = vi.fn();
		const screen = await render(NavigationMenuTest, { onChange });
		await userEvent.click(trigger('Products'));
		await userEvent.keyboard('{Escape}');
		expect(onChange.mock.calls.map(([value]) => value)).toEqual(['products', null]);
		expect(reasons(onChange)).toEqual(['trigger-press', 'escape-key']);

		await screen.rerender({
			onChange: (_value: unknown, details: NavigationMenuChangeDetails) => details.cancel()
		});
		await userEvent.click(trigger('Company'));
		expect(openNames()).toEqual([]);
	});

	it('closes on a press outside, and the press does its own work', async () => {
		const onChange = vi.fn();
		await render(NavigationMenuTest, { onChange, defaultValue: 'products' });
		await expect.poll(openNames).toEqual(['Products']);
		const pressed = vi.fn();
		const before = Array.from(document.querySelectorAll('button')).find(
			(button) => button.textContent === 'Before'
		)!;
		before.addEventListener('click', pressed);
		await userEvent.click(before);
		await expect.poll(openNames).toEqual([]);
		expect(reasons(onChange)).toEqual(['outside-press']);
		expect(pressed).toHaveBeenCalledOnce();
	});

	it('works with items that come and go', async () => {
		const screen = await render(NavigationMenuTest, { defaultValue: 'company' });
		await expect.poll(openNames).toEqual(['Company']);
		await screen.rerender({ showCompany: false });
		await expect.poll(() => link('About')).toBeUndefined();
		await userEvent.click(trigger('Products'));
		await expect.poll(openNames).toEqual(['Products']);
		await screen.rerender({ showCompany: true });
		await userEvent.click(trigger('Company'));
		await expect.poll(openNames).toEqual(['Company']);
		await expect.poll(() => isShown(link('About'))).toBe(true);
	});

	it('leaves nothing in the page after an unmount', async () => {
		const screen = await render(NavigationMenuTest, { indicator: true });
		await userEvent.hover(trigger('Products'));
		await expect.poll(openNames).toEqual(['Products']);
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		screen.unmount();
		expect(document.querySelector('[class*="navigation"], [data-navigation-menu-content]')).toBe(
			null
		);
		point(document.body, 'pointermove', { x: 1, y: 1 });
		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
	});
});

describe('NavigationMenu hover', () => {
	it('opens after the delay and closes after the other one', async () => {
		const onChange = vi.fn();
		await render(NavigationMenuTest, { onChange, delay: 150, closeDelay: 150 });
		await userEvent.hover(trigger('Products'));
		expect(openNames()).toEqual([]);
		await expect.poll(openNames).toEqual(['Products']);
		await userEvent.hover(rest());
		expect(openNames()).toEqual(['Products']);
		await expect.poll(openNames).toEqual([]);
		expect(reasons(onChange)).toEqual(['hover', 'hover-out']);
	});

	it('does not open for a pointer that only goes over a trigger', async () => {
		const onChange = vi.fn();
		await render(NavigationMenuTest, { onChange, delay: 200 });
		const at = middleOf(trigger('Products'));
		point(trigger('Products'), 'pointerenter', at);
		await wait(40);
		point(trigger('Products'), 'pointerleave', at);
		await wait(300);
		expect(onChange).not.toHaveBeenCalled();
	});

	it('stays open while the pointer is on the panel', async () => {
		await render(NavigationMenuTest, { delay: 0, closeDelay: 50 });
		await userEvent.hover(trigger('Products'));
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		await userEvent.hover(link('Phones'));
		await wait(300);
		expect(openNames()).toEqual(['Products']);
		await userEvent.hover(rest());
		await expect.poll(openNames).toEqual([]);
	});

	it('changes the panel at once when the pointer goes to a different trigger', async () => {
		await render(NavigationMenuTest, { delay: 0 });
		const products = trigger('Products');
		const company = trigger('Company');
		point(products, 'pointerenter', middleOf(products));
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		// Sideways, thus out of the area towards the panel.
		const { right, top } = products.getBoundingClientRect();
		point(products, 'pointerleave', { x: right, y: top + 2 });
		point(document, 'pointermove', { x: right + 4, y: top - 20 });
		point(company, 'pointerenter', middleOf(company));
		await expect.poll(openNames).toEqual(['Company']);
	});

	it('keeps the panel when the pointer goes over a different trigger on its way to it', async () => {
		const onChange = vi.fn();
		await render(NavigationMenuTest, { delay: 0, onChange, defaultValue: null });
		const company = trigger('Company');
		const products = trigger('Products');
		point(company, 'pointerenter', middleOf(company));
		await expect.poll(() => isShown(link('About'))).toBe(true);
		await expect.poll(() => viewport().offsetWidth).toBeGreaterThan(200);
		const from = middleOf(company);
		const panel = viewport().getBoundingClientRect();
		point(company, 'pointerleave', from);
		const way = { x: panel.left + 30, y: panel.top - 2 };
		point(document, 'pointermove', way);
		point(products, 'pointerenter', way);
		point(products, 'pointerleave', way);
		point(viewport(), 'pointerenter', { x: way.x, y: panel.top + 4 });
		await wait(300);
		expect(openNames()).toEqual(['Company']);
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it('opens the trigger under the pointer when it stops there', async () => {
		await render(NavigationMenuTest, { delay: 0 });
		const company = trigger('Company');
		const products = trigger('Products');
		point(company, 'pointerenter', middleOf(company));
		await expect.poll(() => viewport().offsetWidth).toBeGreaterThan(200);
		const from = middleOf(company);
		const panel = viewport().getBoundingClientRect();
		point(company, 'pointerleave', from);
		const way = { x: panel.left + 30, y: panel.top - 2 };
		point(document, 'pointermove', way);
		point(products, 'pointerenter', way);
		await expect.poll(openNames).toEqual(['Products']);
	});

	it('keeps a panel that a press opened when the pointer leaves', async () => {
		await render(NavigationMenuTest, { delay: 0, closeDelay: 20 });
		await userEvent.click(trigger('Products'));
		await expect.poll(openNames).toEqual(['Products']);
		await userEvent.hover(rest());
		await wait(200);
		expect(openNames()).toEqual(['Products']);
	});

	it('has no hover with openOnHover={false}, nor for a touch', async () => {
		const screen = await render(NavigationMenuTest, { delay: 0, openOnHover: false });
		const products = trigger('Products');
		point(products, 'pointerenter', middleOf(products));
		await wait(50);
		expect(openNames()).toEqual([]);
		await screen.rerender({ openOnHover: true });
		point(products, 'pointerenter', middleOf(products), 'touch');
		await wait(50);
		expect(openNames()).toEqual([]);
		products.click();
		await expect.poll(openNames).toEqual(['Products']);
		point(products, 'pointerleave', middleOf(products), 'touch');
		products.click();
		await expect.poll(openNames).toEqual([]);
	});
});

describe('NavigationMenu keyboard', () => {
	it('moves in the list with the arrow keys, Home and End', async () => {
		await render(NavigationMenuTest);
		trigger('Products').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedText()).toBe('Company');
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedText()).toBe('Pricing');
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedText()).toBe('Pricing');
		await userEvent.keyboard('{Home}');
		expect(focusedText()).toBe('Products');
		await userEvent.keyboard('{End}{ArrowLeft}');
		expect(focusedText()).toBe('Company');
		expect(openNames()).toEqual([]);
	});

	it('goes into the panel with ArrowDown, and back with ArrowUp', async () => {
		await render(NavigationMenuTest);
		trigger('Products').focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(focusedText).toBe('Phones');
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedText()).toBe('Laptops');
		await userEvent.keyboard('{Home}{ArrowUp}');
		expect(focusedText()).toBe('Products');
		expect(openNames()).toEqual(['Products']);
	});

	it('gives the focus back to the trigger on Escape', async () => {
		await render(NavigationMenuTest);
		trigger('Company').focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(focusedText).toBe('About');
		await userEvent.keyboard('{Escape}');
		await expect.poll(openNames).toEqual([]);
		expect(document.activeElement).toBe(trigger('Company'));
		await expect.poll(() => trigger('Company').getAttribute('data-focus-visible')).toBe('true');
	});

	it('reads the panel after its trigger with Tab', async () => {
		await render(NavigationMenuTest);
		trigger('Products').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		await userEvent.keyboard('{Tab}');
		expect(focusedText()).toBe('Phones');
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(focusedText()).toBe('Products');
		await userEvent.keyboard('{Tab}');
		await tabTo(link('Laptops'));
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Search');
		await userEvent.keyboard('{Tab}');
		expect(focusedText()).toBe('Company');
		await expect.poll(openNames).toEqual([]);
	});

	it('goes on from the trigger that the user clicked, also when the browser does not focus it', async () => {
		await render(NavigationMenuTest);
		// Safari does not focus a button on a click. This does the same in the other browsers.
		trigger('Products').addEventListener('mousedown', (event) => event.preventDefault());
		await userEvent.click(trigger('Products'));
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		expect(focusedText()).toBe('Products');
		expect(trigger('Products').hasAttribute('data-focus-visible')).toBe(false);
		await userEvent.keyboard('{Tab}');
		expect(focusedText()).toBe('Phones');
	});

	it('reads the panel with Option and Tab, the keys for the links in Safari', async () => {
		await render(NavigationMenuTest);
		trigger('Products').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		const press = (target: Element) =>
			target.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'Tab', altKey: true, bubbles: true, cancelable: true })
			);
		expect(press(trigger('Products'))).toBe(false);
		expect(focusedText()).toBe('Phones');
	});

	it('closes when the focus leaves the menu', async () => {
		const onChange = vi.fn();
		await render(NavigationMenuTest, { onChange });
		link('Pricing').focus();
		trigger('Products').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(openNames).toEqual(['Products']);
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(focusedText()).toBe('Before');
		await expect.poll(openNames).toEqual([]);
		expect(reasons(onChange)).toEqual(['trigger-press', 'focus-out']);
	});

	describe('in a page part that can take the focus, such as a dialog', () => {
		/** Opens the panel, with a parent that takes the focus of a press on what cannot take it. */
		async function openInParent(props = {}) {
			const screen = await render(NavigationMenuTest, props);
			screen.container.tabIndex = -1;
			await userEvent.click(trigger('Products'));
			await expect.poll(() => isShown(link('Phones'))).toBe(true);
			return screen.container;
		}

		it('follows a link that the browser does not focus on a press', async () => {
			const onLink = vi.fn();
			const parent = await openInParent({ onLink });
			// Safari does not focus a link on a press: the focus goes to the parent. This does the same
			// in the other browsers.
			link('Phones').addEventListener('mousedown', (event) => {
				event.preventDefault();
				parent.focus();
			});
			await userEvent.click(link('Phones'));
			expect(onLink).toHaveBeenCalledTimes(1);
			await expect.poll(openNames).toEqual([]);
		});

		it('stays open for a press on the panel, beside its links', async () => {
			const parent = await openInParent();
			await userEvent.click(panelOf('Products')!, { position: { x: 2, y: 2 } });
			expect(document.activeElement).toBe(parent);
			expect(openNames()).toEqual(['Products']);
		});

		it('closes for a press on the parent, and when the keyboard goes to it', async () => {
			const onChange = vi.fn();
			const parent = await openInParent({ onChange });
			await userEvent.click(parent, { position: { x: 1, y: 1 } });
			await expect.poll(openNames).toEqual([]);
			trigger('Products').focus();
			await userEvent.keyboard('{Enter}');
			await expect.poll(openNames).toEqual(['Products']);
			parent.focus();
			await expect.poll(openNames).toEqual([]);
			expect(reasons(onChange)).toEqual([
				'trigger-press',
				'outside-press',
				'trigger-press',
				'focus-out'
			]);
		});
	});

	it('keeps the keys of a field in a panel', async () => {
		await render(NavigationMenuTest, { defaultValue: 'products' });
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		const field = document.querySelector<HTMLInputElement>('input')!;
		await userEvent.fill(field, 'ab');
		await userEvent.keyboard('{ArrowLeft}x{Home}y');
		expect(field.value).toBe('yaxb');
		expect(document.activeElement).toBe(field);
	});

	it('changes the left and right keys in a right-to-left page', async () => {
		await render(NavigationMenuTest, { dir: 'rtl' });
		trigger('Products').focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(focusedText()).toBe('Company');
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedText()).toBe('Products');
	});

	it('uses the other axis in a vertical menu', async () => {
		await render(NavigationMenuTest, { orientation: 'vertical' });
		trigger('Products').focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedText()).toBe('Company');
		expect(openNames()).toEqual([]);
		await userEvent.keyboard('{ArrowUp}{ArrowRight}');
		await expect.poll(focusedText).toBe('Phones');
		expect(await axeViolations()).toBe('');
	});
});

describe('NavigationMenu in a panel of a NavigationMenu', () => {
	it('is not a second landmark, and it keeps its own panel', async () => {
		await render(NavigationMenuTest, { nested: true, defaultValue: 'company' });
		await expect.poll(() => isShown(link('Team'))).toBe(true);
		expect(document.querySelectorAll('nav').length).toBe(1);
		await userEvent.click(trigger('Places'));
		await expect.poll(() => isShown(link('Offices'))).toBe(true);
		await expect.poll(() => isShown(link('Team'))).toBe(false);
		expect(openNames()).toEqual(['Company', 'Places']);
		expect(await axeViolations()).toBe('');
	});

	it('closes one menu for each Escape, and all of them after a link', async () => {
		await render(NavigationMenuTest, { nested: true, defaultValue: 'company' });
		await expect.poll(() => isShown(link('Team'))).toBe(true);
		link('Team').focus();
		// The nested menu of this page refuses to close, thus the outer one closes.
		await userEvent.keyboard('{Escape}');
		await expect.poll(openNames).toEqual(['People']);
		expect(document.activeElement).toBe(trigger('Company'));
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => isShown(link('Team'))).toBe(true);
		await userEvent.click(link('Team'));
		await expect.poll(openNames).toEqual(['People']);
	});
});

describe('NavigationMenu in an application', () => {
	const bound = () => JSON.parse(document.querySelector('output')!.textContent!);
	const button = (name: string) =>
		Array.from(document.querySelectorAll('button')).find(
			(element) => element.textContent === name
		)!;

	it.each([undefined, null])('writes to a bound value that starts as %s', async (value) => {
		await render(NavigationMenuBindTest, { value });
		await userEvent.hover(trigger('Products'));
		await expect.poll(bound).toBe('Products');
		await userEvent.hover(link('All Products'));
		await userEvent.click(link('All Products'));
		await expect.poll(bound).toBeNull();
		await userEvent.hover(rest());
		await userEvent.click(trigger('Company'));
		await expect.poll(bound).toBe('Company');
		await userEvent.keyboard('{Escape}');
		await expect.poll(bound).toBeNull();
	});

	it('follows the application, also from a press outside the open menu', async () => {
		await render(NavigationMenuBindTest, { value: 'Products' });
		await expect.poll(() => isShown(link('All Products'))).toBe(true);
		await userEvent.click(button('Open company'));
		await expect.poll(openNames).toEqual(['Company']);
		await expect.poll(() => isShown(link('All Company'))).toBe(true);
		// The pointer did not open this panel, thus it does not close it.
		await userEvent.hover(trigger('Company'));
		await userEvent.hover(rest());
		await wait(400);
		expect(openNames()).toEqual(['Company']);
		await userEvent.click(button('Close all'));
		await expect.poll(openNames).toEqual([]);
		expect(bound()).toBeNull();
	});

	it('waits for the delay only for the first panel, and follows a new delay', async () => {
		const screen = await render(NavigationMenuBindTest, { delay: 5000 });
		await userEvent.hover(trigger('Products'));
		await wait(300);
		expect(openNames()).toEqual([]);
		await userEvent.hover(rest());
		await screen.rerender({ delay: 0 });
		await userEvent.hover(trigger('Products'));
		await expect.poll(openNames).toEqual(['Products']);
		await screen.rerender({ delay: 5000 });
		await userEvent.hover(trigger('Company'));
		await expect.poll(openNames).toEqual(['Company']);
		// A press does not wait.
		await userEvent.keyboard('{Escape}');
		await userEvent.hover(rest());
		await userEvent.click(trigger('Products'));
		await expect.poll(openNames, { timeout: 900 }).toEqual(['Products']);
	});

	it('makes each panel only while it is open with forceMount={false}', async () => {
		const names = () =>
			Array.from(document.querySelectorAll('[data-navigation-menu-content]')).map((panel) =>
				panel.textContent?.trim()
			);
		await render(NavigationMenuBindTest, { forceMount: false });
		expect(names()).toEqual([]);
		trigger('Products').focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(focusedText).toBe('All Products');
		await userEvent.keyboard('{Escape}');
		await expect.poll(names).toEqual([]);
		expect(focusedText()).toBe('Products');
		await userEvent.hover(trigger('Products'));
		await expect.poll(names).toEqual(['All Products']);
		await userEvent.hover(trigger('Company'));
		await expect.poll(names).toEqual(['All Company']);
		await expect.poll(() => viewport().contains(link('All Company'))).toBe(true);
		await userEvent.keyboard('{Escape}');
		await expect.poll(names).toEqual([]);
	});

	it('closes when the user goes back with a panel open, in a menu that stays in the page', async () => {
		const onChange = vi.fn();
		history.pushState({}, '', '#next');
		try {
			await render(NavigationMenuTest, { onChange });
			await userEvent.click(trigger('Products'));
			await expect.poll(openNames).toEqual(['Products']);
			history.back();
			await expect.poll(() => location.hash).toBe('');
			await expect.poll(openNames).toEqual([]);
			expect(reasons(onChange)).toEqual(['trigger-press', 'history']);
		} finally {
			if (location.hash) history.back();
		}
	});

	it('stays open for a link to a place in the page with closeOnClick={false}', async () => {
		await render(NavigationMenuTest, { closeOnClick: false, follow: true });
		await userEvent.click(trigger('Products'));
		await expect.poll(() => isShown(link('Phones'))).toBe(true);
		try {
			await userEvent.click(link('Phones'));
			await expect.poll(() => location.hash).toBe('#phones');
			await wait(100);
			expect(openNames()).toEqual(['Products']);
		} finally {
			history.back();
			await expect.poll(() => location.hash).toBe('');
		}
		await expect.poll(openNames).toEqual([]);
	});
});
