import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	focusedText,
	isShown,
	link,
	middleOf,
	openNames,
	point,
	restCursor,
	trigger,
	wait
} from '../../test-utils/navigation-menu.js';
import { expectNoFalseFocusAttributes } from '../../test-utils/focus-contract.js';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';

restCursor();

it('controls its panel, and the panel comes after it for a screen reader', async () => {
	await render(NavigationMenuTest);
	const products = trigger('Products');
	expect(products.getAttribute('data-state')).toBe('closed');
	await userEvent.click(products);
	await expect.poll(() => products.getAttribute('aria-expanded')).toBe('true');
	expect(products.getAttribute('data-state')).toBe('open');
	const id = products.getAttribute('aria-controls')!;
	expect(document.getElementById(id)!.contains(link('Phones'))).toBe(true);
	expect(products.nextElementSibling?.getAttribute('aria-owns')).toBe(id);
	expectNoFalseFocusAttributes();
});

it('needs no aria-owns when the panel is next to it', async () => {
	await render(NavigationMenuTest, { viewport: false, defaultValue: 'products' });
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	expect(document.querySelector('[aria-owns]')).toBeNull();
});

it('keeps a hovered panel on the first press, and closes it on the second one', async () => {
	await render(NavigationMenuTest, { delay: 0, closeDelay: 20 });
	const products = trigger('Products');
	await userEvent.hover(products);
	await expect.poll(openNames).toEqual(['Products']);
	await userEvent.click(products);
	expect(openNames()).toEqual(['Products']);
	await userEvent.click(products);
	await expect.poll(openNames).toEqual([]);
});

it('does nothing while it is disabled, and the arrow keys go over it', async () => {
	await render(NavigationMenuTest, { disabled: true, delay: 0 });
	const company = trigger('Company');
	expect((company as HTMLButtonElement).disabled).toBe(true);
	point(company, 'pointerenter', middleOf(company));
	company.click();
	expect(openNames()).toEqual([]);
	trigger('Products').focus();
	await userEvent.keyboard('{ArrowRight}');
	expect(focusedText()).toBe('Pricing');
});

it('does not open for a pointer at rest that a key brought to it', async () => {
	await render(NavigationMenuTest, { delay: 0 });
	const at = middleOf(trigger('Products'));
	point(window, 'pointermove', at);
	await userEvent.keyboard('{Escape}');
	// The browser sends this event when the page moves under the pointer, such as after a scroll.
	point(trigger('Products'), 'pointerenter', at);
	await wait(30);
	expect(openNames()).toEqual([]);
	point(trigger('Products'), 'pointermove', { x: at.x + 1, y: at.y });
	await expect.poll(openNames).toEqual(['Products']);
});
