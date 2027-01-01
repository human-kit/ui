import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CollapsibleTest from './collapsible-test.svelte';
import { expectSettledClosed, expectSettledOpen } from '../../test-utils/collapse-open.js';
import {
	framesFor,
	framesUntil,
	heightAnimation,
	installHeightTransition,
	nextFrame,
	seekAnimation
} from '../../test-utils/motion-frames.js';

const DURATION = 400;
const HEIGHT = 200;
const SHOWN = { hidden: false, content: true };

async function mount(props: Record<string, unknown> = {}) {
	await render(CollapsibleTest, props);
	const trigger = document.querySelector<HTMLElement>('[data-testid="trigger"]')!;
	const panel = document.querySelector<HTMLElement>('[data-testid="panel"]')!;
	return { trigger, panel, height: () => panel.getBoundingClientRect().height };
}

describe('Collapsible: a toggle in the middle of the transition', () => {
	let removeStyles: (() => void) | undefined;

	afterEach(() => {
		removeStyles?.();
		removeStyles = undefined;
	});

	function install(duration = DURATION) {
		removeStyles = installHeightTransition('collapsible', duration, 'linear', {
			'[data-testid="panel"]': HEIGHT
		});
	}

	// The tests hold each transition at a part of its time (see `seekAnimation`), and read the
	// transition that the toggle makes. The wall clock does not matter: a frame that comes late
	// on a slow machine changes nothing.
	it('closes from the height it has when the open is interrupted', async () => {
		install();
		const { trigger, panel, height } = await mount();
		await expectSettledClosed(panel);

		trigger.click();
		const open = await framesFor(() => heightAnimation(panel, 'up'));
		seekAnimation(open.animation, 0.5);
		await nextFrame();
		const half = height();
		expect(Math.abs(half - HEIGHT / 2)).toBeLessThan(1);

		trigger.click();
		const close = await framesFor(() => heightAnimation(panel, 'down'));
		// It goes down from where the panel is: not from its full height, and not from 0. The time
		// is the time of the part that was open, not the full duration.
		expect(Math.abs(close.from - half)).toBeLessThan(1);
		expect(close.to).toBe(0);
		expect(Math.abs(close.duration - (DURATION * half) / HEIGHT)).toBeLessThan(DURATION * 0.04);
		expect(panel.hidden).toBe(false);

		close.animation.play();
		await expectSettledClosed(panel);
		expect(panel.querySelector('[data-collapsible-panel-content]')).toBeNull();
	});

	it('opens from the height it has when the close is interrupted', async () => {
		install();
		const { trigger, panel, height } = await mount({ defaultOpen: true });
		await expect
			.poll(() => panel.style.getPropertyValue('--collapsible-panel-height'))
			.toBe(`${HEIGHT}px`);

		trigger.click();
		const close = await framesFor(() => heightAnimation(panel, 'down'));
		seekAnimation(close.animation, 0.4);
		await nextFrame();
		const shown = height();
		expect(Math.abs(shown - HEIGHT * 0.6)).toBeLessThan(1);

		trigger.click();
		const open = await framesFor(() => heightAnimation(panel, 'up'));
		// It goes up from where the panel is: the close does not go on, and the panel does not
		// start at 0. The time is the time of the part that was not open.
		expect(Math.abs(open.from - shown)).toBeLessThan(1);
		expect(Math.abs(open.to - HEIGHT)).toBeLessThan(1);
		expect(Math.abs(open.duration - (DURATION * (HEIGHT - shown)) / HEIGHT)).toBeLessThan(
			DURATION * 0.04
		);

		open.animation.play();
		await expectSettledOpen(panel);
		await expect.poll(height).toBe(HEIGHT);
	});

	// Each toggle comes when the panel is in the middle of the last one: it is held there.
	it('stays in the DOM while each toggle interrupts the one before', async () => {
		install();
		const { trigger, panel, height } = await mount();
		await expectSettledClosed(panel);

		let last = 0;
		let motion: ReturnType<typeof heightAnimation>;
		for (let toggle = 0; toggle < 6; toggle++) {
			trigger.click();
			// It opens on the even toggles and closes on the odd ones, from where it was. It
			// opens more than it closes, so no close gets to 0 before the last one.
			const opens = toggle % 2 === 0;
			motion = await framesFor(() => heightAnimation(panel, opens ? 'up' : 'down'));
			expect(Math.abs(motion.from - last)).toBeLessThan(1);
			const part = opens ? 0.6 : 0.3;
			seekAnimation(motion.animation, part);
			await nextFrame();
			expect(Math.abs(height() - (motion.from + (motion.to - motion.from) * part))).toBeLessThan(1);
			last = height();
			expect({
				hidden: panel.hidden,
				content: panel.querySelector('[data-collapsible-panel-content]') !== null
			}).toEqual(SHOWN);
		}
		motion!.animation.play();
		await expectSettledClosed(panel);
		expect(panel.querySelector('[data-collapsible-panel-content]')).toBeNull();
	});

	for (const forceMount of [false, true]) {
		for (const toggles of [5, 6]) {
			const open = toggles % 2 === 1;
			it(`ends ${open ? 'open' : 'closed'} after ${toggles} toggles in 200 ms${forceMount ? ' (forceMount)' : ''}`, async () => {
				install(150);
				const { trigger, panel, height } = await mount({ forceMount });
				await expectSettledClosed(panel);

				const states: { open: boolean; hidden: HTMLElement['hidden']; content: boolean }[] = [];
				for (let toggle = 0; toggle < toggles; toggle++) {
					trigger.click();
					await new Promise((resolve) => setTimeout(resolve, 40));
					states.push({
						open: trigger.getAttribute('aria-expanded') === 'true',
						hidden: panel.hidden,
						content: panel.querySelector('[data-collapsible-panel-content]') !== null
					});
				}
				// An open panel is never hidden, and never without its content. A closed one can be
				// at rest already: a close at a height of 0 has no transition to wait for.
				for (const [index, state] of states.entries()) {
					expect(state.open, JSON.stringify(states)).toBe(index % 2 === 0);
					if (state.open) expect(state, JSON.stringify(states)).toMatchObject(SHOWN);
				}

				if (open) await expectSettledOpen(panel);
				else await expectSettledClosed(panel);
				// At rest: the size of the content or nothing, no transition and no status left.
				await framesUntil(() => panel.getAnimations().length === 0);
				for (let frame = 0; frame < 5; frame++) await nextFrame();
				expect(trigger.getAttribute('aria-expanded')).toBe(String(open));
				expect(panel.hidden).toBe(!open);
				expect(height()).toBe(open ? HEIGHT : 0);
				expect(panel.hasAttribute('data-starting-style')).toBe(false);
				expect(panel.hasAttribute('data-ending-style')).toBe(false);
				expect(panel.style.height).toBe('');
				expect(panel.style.getPropertyValue('--collapsible-panel-height')).toBe(
					open ? `${HEIGHT}px` : forceMount ? `${HEIGHT}px` : '0px'
				);
				expect(panel.querySelector('[data-collapsible-panel-content]') !== null).toBe(
					open || forceMount
				);
				expect(panel.getAnimations()).toHaveLength(0);
			});
		}
	}
});

describe.each([false, true])('Collapsible: one close, with forceMount=%s', (forceMount) => {
	let removeStyles: (() => void) | undefined;
	afterEach(() => removeStyles?.());

	it('takes no frame when nothing moves', async () => {
		const { trigger, panel, height } = await mount({ defaultOpen: true, forceMount });
		await expectSettledOpen(panel);
		expect(height()).toBeGreaterThan(0);
		trigger.click();
		await nextFrame();
		expect(height()).toBe(0);
		expect(panel.hidden).toBe(true);
	});

	it('goes down from its measured height when the exit has motion', async () => {
		removeStyles = installHeightTransition('collapsible', DURATION, 'linear', {
			'[data-testid="panel"]': HEIGHT
		});
		const { trigger, panel, height } = await mount({ defaultOpen: true, forceMount });
		await expectSettledOpen(panel);
		const measured = () => panel.style.getPropertyValue('--collapsible-panel-height');
		await expect.poll(measured).toBe(`${HEIGHT}px`);
		trigger.click();
		const close = await framesFor(() => heightAnimation(panel, 'down'));
		expect([close.from, close.to, close.duration]).toEqual([HEIGHT, 0, DURATION]);
		seekAnimation(close.animation, 0.5);
		await nextFrame();
		// The size stays the open one until the end, for an exit that reads the variable.
		expect(measured()).toBe(`${HEIGHT}px`);
		expect(Math.abs(height() - HEIGHT / 2)).toBeLessThan(1);
		expect(panel.hidden).toBe(false);
		close.animation.play();
		await expectSettledClosed(panel);
	});
});
