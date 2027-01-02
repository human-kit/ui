import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { restCursor, trigger } from '../../test-utils/navigation-menu.js';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';

restCursor();

const indicator = () => document.querySelector<HTMLElement>('[data-navigation-menu-indicator]');
const variable = (name: string) => indicator()?.style.getPropertyValue(`--active-trigger-${name}`);

it('gives the box of the open trigger, and goes away on close', async () => {
	await render(NavigationMenuTest, { indicator: true });
	expect(indicator()).toBeNull();
	await userEvent.click(trigger('Products'));
	await expect
		.poll(() => parseFloat(variable('width') ?? ''))
		.toBeCloseTo(trigger('Products').getBoundingClientRect().width, 0);
	expect(indicator()!.getAttribute('aria-hidden')).toBe('true');
	const left = parseFloat(variable('left')!);
	await userEvent.click(trigger('Company'));
	await expect.poll(() => parseFloat(variable('left')!)).toBeGreaterThan(left);
	const box = trigger('Company').getBoundingClientRect();
	const parent = indicator()!.offsetParent!.getBoundingClientRect();
	expect(parseFloat(variable('left')!)).toBeCloseTo(box.left - parent.left, 0);
	expect(parseFloat(variable('top')!)).toBeCloseTo(box.top - parent.top, 0);
	await userEvent.keyboard('{Escape}');
	await expect.poll(indicator).toBeNull();
});

it('has the box of the trigger at rest, when it opens while a press has it scaled', async () => {
	await render(NavigationMenuTest, { indicator: true });
	const { width, height } = trigger('Products').getBoundingClientRect();
	trigger('Products').style.scale = '0.8';
	await userEvent.click(trigger('Products'));
	await expect.poll(() => parseFloat(variable('width') ?? '')).toBeCloseTo(width, 0);
	expect(parseFloat(variable('height')!)).toBeCloseTo(height, 0);
});
