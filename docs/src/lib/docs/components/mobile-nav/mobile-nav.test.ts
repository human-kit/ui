import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page as browserPage, userEvent } from 'vitest/browser';
import MobileNav from './mobile-nav.svelte';
import { nav } from '../../nav.js';
// The styles of the site: the drawer and the nav groups move through their Tailwind classes.
import '../../../../app.css';

type Sample = { group: string; height: number; content: number; starting: boolean };

function nextFrame(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

describe('MobileNav', () => {
	// The nav groups are open, and the drawer renders them anew on each open. They used to
	// grow from 0 to their content while the drawer slid in, every time: the list under the
	// first group fell down the panel during the slide.
	it('slides the drawer in with its nav groups already open, on every open', async () => {
		await browserPage.viewport(375, 812);
		const screen = await render(MobileNav, { nav });

		for (let open = 0; open < 2; open++) {
			// Without the header around it, the trigger sits under the edge swipe area.
			(screen.getByRole('button', { name: 'Open navigation' }).element() as HTMLElement).click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const samples: Sample[][] = [];
			for (let frame = 0; frame < 12; frame++) {
				const panels = [
					...document.querySelectorAll<HTMLElement>('[role="dialog"] [data-collapsible-panel]')
				];
				samples.push(
					panels.map((panel, index) => ({
						group: nav[index].label,
						height: Math.round(panel.getBoundingClientRect().height),
						content: Math.round(
							(panel.firstElementChild as HTMLElement).getBoundingClientRect().height
						),
						starting: panel.hasAttribute('data-starting-style')
					}))
				);
				await nextFrame();
			}

			expect(samples[0]).toHaveLength(nav.length);
			for (const frame of samples) {
				for (const panel of frame) {
					expect(panel.content, panel.group).toBeGreaterThan(0);
					expect(panel, JSON.stringify(samples.map((f) => f[0]))).toEqual({
						...panel,
						height: panel.content,
						starting: false
					});
				}
			}

			await userEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		}
	});
});
