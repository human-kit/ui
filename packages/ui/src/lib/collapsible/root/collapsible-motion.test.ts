import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CollapsibleTest from './collapsible-test.svelte';
import { expectSettledClosed, expectSettledOpen } from '../../test-utils/collapse-open.js';
import {
	framesUntil,
	installHeightTransition,
	expectTurn,
	nextFrame,
	sampleHeight
} from '../../test-utils/motion-frames.js';

const DURATION = 400;
const HEIGHT = 200;
// The speed of the transition in pixels per millisecond, the distance of one frame at 60 frames
// per second, and the room left for a late frame.
const SPEED = HEIGHT / DURATION;
const STEP = SPEED * (1000 / 60);
const LATE = STEP * 4;

const SHOWN = { hidden: false, content: true };

function mount(props: Record<string, unknown> = {}) {
	render(CollapsibleTest, props);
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

	it('closes from the height it has when the open is interrupted', async () => {
		install();
		const { trigger, panel, height } = mount();
		await expectSettledClosed(panel);

		trigger.click();
		await framesUntil(() => height() >= HEIGHT * 0.4);
		expect(height()).toBeLessThan(HEIGHT * 0.9);
		trigger.click();
		// The next frame is lower: no frame at the full height, and none that waits.
		expectTurn(await sampleHeight(100, height), 'down', SPEED, STEP);
		expect(panel.hidden).toBe(false);
		await expectSettledClosed(panel);
		expect(panel.querySelector('[data-collapsible-panel-content]')).toBeNull();
	});

	it('opens from the height it has when the close is interrupted', async () => {
		install();
		const { trigger, panel, height } = mount({ defaultOpen: true });
		await expect
			.poll(() => panel.style.getPropertyValue('--collapsible-panel-height'))
			.toBe(`${HEIGHT}px`);

		trigger.click();
		await framesUntil(() => height() <= HEIGHT * 0.6);
		expect(height()).toBeGreaterThan(HEIGHT * 0.1);
		trigger.click();
		// The next frame is higher: the close does not go on, and the panel does not start at 0.
		expectTurn(await sampleHeight(100, height), 'up', SPEED, STEP);
		await expectSettledOpen(panel);
		await expect.poll(height).toBe(HEIGHT);
	});

	// Each toggle comes when the panel moved from the last one: all of them interrupt a
	// transition, on any machine.
	it('stays in the DOM while each toggle interrupts the one before', async () => {
		install();
		const { trigger, panel, height } = mount();
		await expectSettledClosed(panel);

		let last = 0;
		for (let toggle = 0; toggle < 6; toggle++) {
			trigger.click();
			// It opens on the even toggles and closes on the odd ones, from where it was. It
			// opens more than it closes, so no close gets to 0 before the last one.
			const opens = toggle % 2 === 0;
			const move = opens ? 80 : 40;
			const from = last;
			await framesUntil(() => (opens ? height() >= from + move : height() <= from - move));
			const now = height();
			expect(Math.abs(now - last)).toBeLessThan(move + LATE);
			last = now;
			expect({
				hidden: panel.hidden,
				content: panel.querySelector('[data-collapsible-panel-content]') !== null
			}).toEqual(SHOWN);
		}
		await expectSettledClosed(panel);
		expect(panel.querySelector('[data-collapsible-panel-content]')).toBeNull();
	});

	for (const forceMount of [false, true]) {
		for (const toggles of [5, 6]) {
			const open = toggles % 2 === 1;
			it(`ends ${open ? 'open' : 'closed'} after ${toggles} toggles in 200 ms${forceMount ? ' (forceMount)' : ''}`, async () => {
				install(150);
				const { trigger, panel, height } = mount({ forceMount });
				await expectSettledClosed(panel);

				const states: { open: boolean; hidden: boolean; content: boolean }[] = [];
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
