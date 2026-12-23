import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import LayersTest, { CLOSES, LOWER, UPPER } from './layers-focus-return-test.svelte';

const layers = () => document.querySelectorAll('.layer').length;
const open = () => document.querySelectorAll('.layer[data-state=open]').length;
const named = (name: string) =>
	Array.from(document.querySelectorAll<HTMLElement>('button, [role=menuitem]')).find(
		(element) => element.textContent?.trim() === name
	);
const focused = () => document.activeElement?.textContent?.trim();

/** Opens the two layers with real presses. Returns the button that opened the lower one. */
async function openBoth(props: Record<string, unknown>) {
	render(LayersTest, props);
	const trigger = named('Edit')!;
	await userEvent.click(page.elementLocator(trigger));
	await expect.poll(() => named('Delete')).toBeTruthy();
	await expect.poll(() => document.activeElement?.closest('.layer')).toBeTruthy();
	await userEvent.click(page.elementLocator(named('Delete')!));
	await expect.poll(() => named('Confirm')).toBeTruthy();
	// A non-modal popover leaves the focus on its trigger.
	const takesFocus = props.upper !== 'NonModalPopover';
	await expect
		.poll(() => named('Confirm')!.closest('.layer')!.matches(':focus-within'))
		.toBe(takesFocus);
	return trigger;
}

afterEach(() => document.body.classList.remove('slow', 'long'));

const PAIRS = LOWER.flatMap((lower) => UPPER.map((upper) => ({ lower, upper })));
const WAYS = CLOSES.flatMap((closes) => [false, true].map((slow) => ({ closes, slow })));

describe.each(PAIRS)('$upper over $lower', (pair) => {
	it.each(WAYS)('gives the focus to the first trigger ($closes, slow: $slow)', async (way) => {
		document.body.classList.toggle('slow', way.slow);
		const trigger = await openBoth({ ...pair, closes: way.closes });
		await userEvent.click(page.elementLocator(named('Confirm')!));
		await expect.poll(layers).toBe(0);
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('gives the focus back one layer at a time on Escape', async () => {
		const trigger = await openBoth(pair);
		await userEvent.keyboard('{Escape}');
		await expect.poll(layers).toBe(1);
		await expect.poll(focused).toBe('Delete');
		await userEvent.keyboard('{Escape}');
		await expect.poll(layers).toBe(0);
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	// The exit is long here: the second key and the second press come while the upper layer leaves.
	it('closes the lower layer on an Escape during the exit of the upper one', async () => {
		document.body.classList.add('long');
		const trigger = await openBoth(pair);
		await userEvent.keyboard('{Escape}{Escape}');
		expect(layers()).toBe(2);
		await expect.poll(open).toBe(0);
		await expect.poll(() => document.activeElement).toBe(trigger);
		// Each key closed one layer, and the next one is not for them.
		const key = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
		document.dispatchEvent(key);
		expect(key.defaultPrevented).toBe(false);
	});
});

describe.each(LOWER)('a double click outside, over a %s', (lower) => {
	it.each(['Dialog', 'Drawer'] as const)('closes the %s only', async (upper) => {
		document.body.classList.add('long');
		await openBoth({ lower, upper });
		await userEvent.dblClick(document.body, { position: { x: 5, y: 5 }, force: true });
		await expect.poll(open).toBe(1);
		expect(layers()).toBe(2);
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(open()).toBe(1);
	});
});
