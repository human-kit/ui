import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { panelOf } from '../../test-utils/stepper.js';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Content', () => {
	it('keeps the text of its fields when the user comes back', async () => {
		const { container } = await render(Fixture, {
			props: { steps: [{ value: 'a', field: true }, { value: 'b' }] }
		});
		const field = container.querySelector('input')!;
		await page.getByRole('textbox').fill('kept');
		await page.getByRole('button', { name: 'Next' }).click();
		await expect
			.element(field.closest<HTMLElement>('[data-stepper-content]'))
			.toHaveAttribute('hidden');
		await page.getByRole('button', { name: 'Back' }).click();
		expect(container.querySelector('input')).toBe(field);
		expect(field.value).toBe('kept');
	});

	it('gives the direction of the change', async () => {
		const { container } = await render(Fixture, { props: {} });
		const direction = () =>
			container
				.querySelector('[data-stepper-content]:not([hidden], [data-exiting])')!
				.getAttribute('data-direction');
		expect(direction()).toBeNull();
		await page.getByRole('button', { name: 'Next' }).click();
		expect(direction()).toBe('next');
		await page.getByRole('button', { name: 'Back' }).click();
		expect(direction()).toBe('previous');
	});

	it('keeps the panel that goes out until its motion ends', async () => {
		const { container } = await render(Fixture, {
			props: {
				panelClass: 'moving-panel',
				inForm: true,
				steps: [{ value: 'a', field: true }, { value: 'b' }]
			}
		});
		const first = container.querySelector<HTMLElement>('[data-stepper-content]')!;
		// Nothing moves in the first render.
		expect(first.hasAttribute('data-entering')).toBe(false);
		await page.getByRole('textbox').fill('kept');
		container.querySelector<HTMLElement>('[data-stepper-next]')!.click();
		flushSync();
		const second = container.querySelectorAll<HTMLElement>('[data-stepper-content]')[1];
		expect(first.getAttribute('data-exiting')).toBe('true');
		expect(first.getAttribute('data-direction')).toBe('next');
		expect(first.inert).toBe(true);
		expect(first.hidden).toBe(false);
		expect(second.getAttribute('data-entering')).toBe('true');
		expect(new FormData(container.querySelector('form')!).get('a')).toBe('kept');
		await expect.poll(() => first.hidden).toBe(true);
		expect(first.inert).toBe(false);
		await expect.poll(() => second.hasAttribute('data-entering')).toBe(false);
		expect(panelOf(container)).toBe('b');
		expect(new FormData(container.querySelector('form')!).get('a')).toBe('kept');
	});

	it('does not move the page while a panel goes out', async () => {
		const { container } = await render(Fixture, {
			props: { panelClass: 'moving-panel tall-panel', steps: [{ value: 'a' }, { value: 'b' }] }
		});
		const button = container.querySelector('[data-stepper-previous]')!;
		const places = () => {
			const shown = [...container.querySelectorAll('[data-stepper-content]:not([hidden])')];
			return {
				panels: shown.map((panel) => {
					const { left, top, width, height } = panel.getBoundingClientRect();
					return [left, top, width, height].map(Math.round).join();
				}),
				button: button.getBoundingClientRect().top
			};
		};
		const start = places();
		for (const part of ['next', 'previous']) {
			container.querySelector<HTMLElement>(`[data-stepper-${part}]`)!.click();
			flushSync();
			// The panel that goes out and the one that comes in are at one place.
			const { panels, button: top } = places();
			expect(panels).toEqual([start.panels[0], start.panels[0]]);
			expect(top).toBe(start.button);
			await expect.poll(() => places().panels.length).toBe(1);
			expect(places()).toEqual(start);
		}
		for (const panel of container.querySelectorAll('[data-stepper-content]')) {
			expect(panel.getAttribute('style') || null).toBeNull();
		}
	});

	it('keeps a panel that goes out in its item, in a vertical list', async () => {
		const { container } = await render(Fixture, {
			props: { panelClass: 'moving-panel', inItem: true, root: { orientation: 'vertical' } }
		});
		container.querySelector<HTMLElement>('[data-stepper-next]')!.click();
		flushSync();
		const exiting = container.querySelector<HTMLElement>('[data-stepper-content][data-exiting]')!;
		expect(getComputedStyle(exiting).position).toBe('static');
	});

	it('gives the direction of a change from the outside', async () => {
		const screen = await render(Fixture, { props: { value: 'review' } });
		await screen.rerender({ value: 'account' });
		const panel = screen.container.querySelector('[data-stepper-content][data-state="current"]')!;
		expect(panel.getAttribute('data-direction')).toBe('previous');
	});

	it('renders all of the panels from the start with `forceMount`', async () => {
		const { container } = await render(Fixture, { props: { forceMount: true } });
		expect(container.querySelectorAll('[data-stepper-content]')).toHaveLength(3);
		expect(container.querySelectorAll('[data-stepper-content][hidden]')).toHaveLength(2);
	});

	it('comes in from the side of the move with a transition', async () => {
		const styles = document.createElement('style');
		styles.textContent = `
			[data-stepper-content] { transition: translate 200ms linear; }
			[data-stepper-content][data-starting-style][data-direction='next'] { translate: 100px; }
			[data-stepper-content][data-starting-style][data-direction='previous'] { translate: -100px; }`;
		document.head.append(styles);
		try {
			const { container } = await render(Fixture, { props: {} });
			const shown = () =>
				container.querySelector('[data-stepper-content]:not([hidden], [data-exiting])')!;
			expect(shown().hasAttribute('data-starting-style')).toBe(false);
			for (const [name, sign] of [
				['next', 1],
				['next', 1],
				['previous', -1]
			] as const) {
				container.querySelector<HTMLElement>(`[data-stepper-${name}]`)!.click();
				flushSync();
				const panel = shown();
				const place = () => (parseFloat(getComputedStyle(panel).translate) || 0) * sign;
				expect(place()).toBe(100);
				const seen: number[] = [];
				await expect
					.poll(() => {
						seen.push(place());
						return panel.hasAttribute('data-starting-style') ? null : Math.abs(place());
					})
					.toBe(0);
				expect(seen).toEqual([...seen].sort((a, b) => b - a));
				// A panel that comes back in the middle of its exit has no start state.
				await expect.poll(() => container.querySelector('[data-exiting]')).toBeNull();
			}
		} finally {
			styles.remove();
		}
	});
});
