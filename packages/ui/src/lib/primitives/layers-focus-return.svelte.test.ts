import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import LayersTest, { CLOSES, LOWER, UPPER } from './layers-focus-return-test.svelte';

const layers = () => document.querySelectorAll('.layer').length;
const named = (name: string) =>
	Array.from(document.querySelectorAll<HTMLElement>('button, [role=menuitem]')).find(
		(element) => element.textContent?.trim() === name
	);
const focused = () => document.activeElement?.textContent?.trim();

/** Opens the two layers with real presses. Returns the button that opened the lower one. */
async function openBoth(props: Record<string, unknown>) {
	await render(LayersTest, props);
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

afterEach(() => document.body.classList.remove('slow'));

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
});
