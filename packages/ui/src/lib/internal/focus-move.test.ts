import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import FocusMoveTest, { type FrameSurface } from './focus-move-test.svelte';

const trigger = () => document.querySelector<HTMLElement>('[aria-expanded]')!;
const isOpen = () => trigger().getAttribute('aria-expanded') === 'true';

async function open(surface: FrameSurface, frameInside: boolean) {
	await render(FocusMoveTest, { surface, frameInside });
	await userEvent.click(trigger());
	await expect.poll(isOpen).toBe(true);
	// The press that opened it is over, and its focus is in place.
	await new Promise((resolve) => setTimeout(resolve, 60));
}

const pressInFrame = () =>
	userEvent.click(page.frameLocator(page.getByTitle('Frame')).getByRole('button'), {
		force: true
	});

describe('A press in an iframe', () => {
	it.each<FrameSurface>(['menu', 'popover', 'navigation menu', 'select'])(
		'closes an open %s, and leaves the focus in the frame',
		async (surface) => {
			await open(surface, false);
			await pressInFrame();
			await expect.poll(isOpen).toBe(false);
			await new Promise((resolve) => setTimeout(resolve, 60));
			expect(document.activeElement?.tagName).toBe('IFRAME');
		}
	);

	it.each<FrameSurface>(['menu', 'popover', 'navigation menu'])(
		'leaves a %s open when the frame is in it',
		async (surface) => {
			await open(surface, true);
			await pressInFrame();
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(isOpen()).toBe(true);
		}
	);
});
