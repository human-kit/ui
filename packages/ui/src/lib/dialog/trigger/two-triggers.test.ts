import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TwoTriggersTest, { type TwoTriggers } from './two-triggers-test.svelte';

const layer = () => document.querySelector<HTMLElement>('[aria-label="Layer"]');

describe.each<TwoTriggers>(['dialog', 'drawer', 'popover', 'menu'])(
	'Two triggers of one %s',
	(kind) => {
		it.each(['Top', 'Bottom'])(
			'gives the focus back to the one that opened it: %s',
			async (name) => {
				const screen = await render(TwoTriggersTest, { kind });
				const trigger = screen.getByRole('button', { name }).element() as HTMLElement;
				for (const open of [
					() => userEvent.click(trigger),
					() => (trigger.focus(), userEvent.keyboard('{Enter}'))
				]) {
					await open();
					await expect.poll(layer).not.toBeNull();
					if (kind === 'popover' || kind === 'menu') {
						// The panel goes under its own trigger.
						await expect
							.poll(
								() => layer()!.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom
							)
							.toBeCloseTo(4, 0);
					}
					await userEvent.keyboard('{Escape}');
					await expect.poll(layer).toBeNull();
					await expect.poll(() => document.activeElement).toBe(trigger);
				}
			}
		);
	}
);
