import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { framesUntil, nextFrame } from '../test-utils/motion-frames.js';
import type { ToastManager } from '../toast/index.js';
import ToastTest from '../toast/provider/toast-test.svelte';
import PresenceMotionTest from './presence-motion-test.svelte';
import PresenceSwapTest from './presence-swap-test.svelte';

let sheet: HTMLStyleElement | undefined;

function css(text: string) {
	sheet?.remove();
	sheet = document.createElement('style');
	sheet.textContent = text;
	document.head.append(sheet);
}

// The pointer stays where the test file before this one left it. On the trigger of the tooltip, it
// opened the tooltip, and the toggle of the test then closed it.
beforeEach(() => userEvent.hover(document.body, { position: { x: 0, y: 0 } }));

afterEach(() => sheet?.remove());

const find = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const get = (id: string) => find(id)!;
/** The opacity that shows, or 0 without the element. */
const opacity = (id: string) => (find(id) ? Number(getComputedStyle(get(id)).opacity) : 0);
const toggle = () => get('toggle').click();
const running = (id: string, name: string) =>
	get(id)
		.getAnimations()
		.some((animation) => (animation as CSSAnimation).animationName === name);

/** The value at each of the next `count` frames, with the time of the frame. */
async function frames(count: number, read: () => number) {
	const samples: { at: number; value: number }[] = [];
	for (let index = 0; index < count; index++) {
		const at = await nextFrame();
		samples.push({ at, value: read() });
	}
	return samples;
}

/** A transition of the opacity, with its start and its end values on two attributes. */
const fade = (id: string, enter: string, exit: string, duration: number) => `
	[data-testid='${id}'] { transition: opacity ${duration}ms linear; }
	[data-testid='${id}'][${enter}], [data-testid='${id}'][${exit}] { opacity: 0; }
`;
const NAMES = [
	['data-entering', 'data-exiting'],
	['data-starting-style', 'data-ending-style']
] as const;

describe('a transition', () => {
	for (const surface of ['popover', 'menu', 'tooltip', 'dialog'] as const) {
		for (const [enter, exit] of NAMES) {
			it(`of ${surface} written with ${enter} moves by the second frame`, async () => {
				css(fade('panel', enter, exit, 400));
				await render(PresenceMotionTest, { surface });
				await nextFrame();
				toggle();

				const [first] = await frames(1, () => opacity('panel'));
				await nextFrame();
				const moves = get('panel').getAnimations().length;
				const [, , later] = await frames(3, () => opacity('panel'));

				// The first frame has the start value: no flash of the open panel.
				expect(first.value).toBeLessThan(0.1);
				// The transition, and not the value: a cold browser starts its clock a frame late.
				expect(moves).toBe(1);
				expect(later.value).toBeGreaterThan(first.value);
			});

			it(`of ${surface} written with ${enter} turns back from where it is`, async () => {
				css(fade('panel', enter, exit, 1500));
				await render(PresenceMotionTest, { surface, open: true });
				await framesUntil(() => opacity('panel') === 1, 4000);
				toggle();
				await framesUntil(() => opacity('panel') < 0.5);
				const before = opacity('panel');
				const start = performance.now();
				toggle();

				const samples = await frames(6, () => opacity('panel'));

				// It goes up from the first frame, with no jump that the time does not explain.
				let previous = { at: start, value: before - 0.05 };
				for (const sample of samples) {
					// A slow machine can reach the end in these frames.
					if (previous.value < 1) expect(sample.value).toBeGreaterThan(previous.value);
					previous = sample;
				}
				// CSS shortens the way back, thus the speed is a little more than 1 / 1500.
				const last = samples.at(-1)!;
				expect(last.value - before).toBeLessThan((last.at - start) / 1000 + 0.1);
			});
		}
	}

	it('of the overlay moves by the second frame, whatever the motion of the panel is', async () => {
		css(`${fade('overlay', 'data-entering', 'data-exiting', 400)}
			@keyframes hk-in { from { opacity: 0; } }
			[data-testid='panel'][data-entering] { animation: hk-in 400ms linear; }`);
		await render(PresenceMotionTest, { surface: 'dialog' });
		await nextFrame();
		toggle();

		const samples = await frames(4, () => opacity('overlay'));

		expect(samples[0].value).toBeLessThan(0.1);
		expect(samples[3].value).toBeGreaterThan(samples[0].value);
	});

	it('with starting styles keeps data-entering until it ends', async () => {
		css(fade('panel', 'data-starting-style', 'data-ending-style', 300));
		await render(PresenceMotionTest, { surface: 'popover' });
		toggle();
		await framesUntil(() => opacity('panel') > 0.3);

		expect(get('panel').hasAttribute('data-starting-style')).toBe(false);
		expect(get('panel').hasAttribute('data-entering')).toBe(true);
		await framesUntil(() => !get('panel').hasAttribute('data-entering'));
		expect(opacity('panel')).toBe(1);
	});

	it('of a drawer keeps data-entering until the slide ends', async () => {
		css(`[data-testid='panel'] { transition: translate 300ms linear; }
			[data-testid='panel'][data-starting-style] { translate: 0 100%; }`);
		await render(PresenceMotionTest, { surface: 'drawer' });
		toggle();
		await nextFrame();
		await nextFrame();
		await nextFrame();

		expect(get('panel').hasAttribute('data-starting-style')).toBe(false);
		expect(get('panel').getAnimations().length).toBe(1);
		expect(get('panel').hasAttribute('data-entering')).toBe(true);
		await framesUntil(() => !get('panel').hasAttribute('data-entering'));
		expect(get('panel').getAnimations().length).toBe(0);
	});
});

describe('a keyframe animation', () => {
	const KEYFRAMES = '@keyframes hk-in { from { opacity: 0; } }';

	it('plays to its end while data-entering is on', async () => {
		css(`${KEYFRAMES} [data-testid='panel'][data-entering] { animation: hk-in 300ms linear; }`);
		await render(PresenceMotionTest, { surface: 'popover' });
		toggle();
		await framesUntil(() => opacity('panel') > 0.5 && opacity('panel') < 1);

		expect(running('panel', 'hk-in')).toBe(true);
		let last = 0;
		await framesUntil(() => {
			if (get('panel').hasAttribute('data-entering')) last = opacity('panel');
			return !get('panel').hasAttribute('data-entering');
		});
		expect(last).toBeGreaterThan(0.7);
	});

	it('plays on an element that has a transition too', async () => {
		css(`${KEYFRAMES} [data-testid='panel'] { transition: color 100ms; }
			[data-testid='panel'][data-entering] { animation: hk-in 300ms linear; }`);
		await render(PresenceMotionTest, { surface: 'popover' });
		toggle();
		await framesUntil(() => opacity('panel') > 0.6 && opacity('panel') < 1);

		expect(get('panel').hasAttribute('data-entering')).toBe(true);
	});

	it('of the content plays under a panel with a transition', async () => {
		css(`${KEYFRAMES} [data-testid='panel'] { transition: opacity 400ms linear; }
			[data-entering] [data-testid='child'] { animation: hk-in 400ms linear; }`);
		await render(PresenceMotionTest, { surface: 'popover' });
		toggle();
		await framesUntil(() => opacity('child') > 0.5 && opacity('child') < 1);

		expect(running('child', 'hk-in')).toBe(true);
	});

	it('of the overlay plays over a panel with a transition', async () => {
		css(`${KEYFRAMES} ${fade('panel', 'data-entering', 'data-exiting', 100)}
			[data-testid='overlay'][data-entering] { animation: hk-in 400ms linear; }`);
		await render(PresenceMotionTest, { surface: 'dialog' });
		toggle();
		await framesUntil(() => opacity('overlay') > 0.6, 3000);

		expect(running('overlay', 'hk-in')).toBe(true);
	});

	it('that repeats without end does not hold the start values', async () => {
		css(`${fade('panel', 'data-entering', 'data-exiting', 400)} ${KEYFRAMES}
			[data-testid='child'] { animation: hk-in 400ms linear infinite; }`);
		await render(PresenceMotionTest, { surface: 'popover' });
		await nextFrame();
		toggle();

		const samples = await frames(4, () => opacity('panel'));

		expect(samples[3].value).toBeGreaterThan(0);
	});
});

describe('a panel that is open from the start', () => {
	it('shows with no enter', async () => {
		css(fade('panel', 'data-starting-style', 'data-ending-style', 400));
		await render(PresenceMotionTest, { surface: 'dialog', open: true });

		expect(get('panel').hasAttribute('data-starting-style')).toBe(false);
		expect(get('panel').hasAttribute('data-entering')).toBe(false);
		expect(opacity('panel')).toBe(1);
	});
});

describe('an exit with no motion', () => {
	const parts = () => document.querySelectorAll('[data-testid="part"]').length;
	const swap = () => document.querySelector<HTMLButtonElement>('button')!.click();

	/** The number of parts at each frame that the browser paints. */
	async function framesAfterSwap(count: number) {
		swap();
		return (await frames(count, parts)).map((sample) => sample.value);
	}

	it('never paints two parts that change places', async () => {
		await render(PresenceSwapTest);
		expect(parts()).toBe(1);
		expect(await framesAfterSwap(4)).toEqual([1, 1, 1, 1]);
		expect(await framesAfterSwap(4)).toEqual([1, 1, 1, 1]);
		expect(get('part').textContent).toBe('A');
	});

	// `transition-none` of Tailwind takes the property away and leaves the duration.
	for (const [name, exit] of [
		['a transition', 'transition-property:none;transition-duration:600ms'],
		['an animation', 'animation-name:none;animation-duration:600ms']
	]) {
		it(`does not wait for the duration of ${name} that is none`, async () => {
			await render(PresenceSwapTest, { exit });
			expect(await framesAfterSwap(4)).toEqual([1, 1, 1, 1]);
		});
	}

	it('keeps the part that goes out until its motion ends', async () => {
		await render(PresenceSwapTest, { exit: 'opacity:0;transition:opacity 600ms' });
		expect((await framesAfterSwap(2)).at(-1)).toBe(2);
		await expect.poll(parts, { timeout: 3000 }).toBe(1);
		expect(get('part').textContent).toBe('B');
	});

	it('keeps the element when it opens again before the exit is in the DOM', async () => {
		await render(PresenceMotionTest, { surface: 'popover' });
		toggle();
		await framesUntil(() => !!find('panel') && !get('panel').hasAttribute('data-entering'));
		const panel = get('panel');

		flushSync(toggle);
		flushSync(toggle);

		expect((await frames(4, () => Number(find('panel') === panel))).map((s) => s.value)).toEqual([
			1, 1, 1, 1
		]);
		expect(panel.getAttribute('data-state')).toBe('open');
		expect(panel.hasAttribute('data-ending-style')).toBe(false);
		expect(panel.hasAttribute('data-entering')).toBe(false);
	});

	it('goes in the frame of the close, and gives the focus back', async () => {
		await render(PresenceMotionTest, { surface: 'menu' });
		const trigger = document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!;
		trigger.focus();
		trigger.click();
		await framesUntil(() => !!find('panel') && get('panel').contains(document.activeElement));

		document.activeElement!.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
		);
		await nextFrame();

		expect(find('panel')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});
});

// A surface can open under a tab panel that is hidden, or a `details` that is closed. The browser
// runs no motion there and sends no end event.
describe('a surface with display: none', () => {
	for (const surface of ['popover', 'menu', 'tooltip', 'dialog', 'drawer'] as const) {
		for (const [name, motion] of [
			['a transition', fade('panel', 'data-starting-style', 'data-ending-style', 100)],
			['a transition on data-entering', fade('panel', 'data-entering', 'data-exiting', 100)],
			[
				'keyframes',
				`@keyframes hk-in { from { opacity: 0; } }
				[data-testid='panel'][data-entering], [data-testid='panel'][data-exiting] { animation: hk-in 100ms; }`
			]
		] as const) {
			it(`of ${surface} finishes its enter and its exit, with ${name}`, async () => {
				css(`${motion} [data-testid='panel'] { display: none !important; }`);
				await render(PresenceMotionTest, { surface });
				await nextFrame();

				toggle();
				await framesUntil(() => !!find('panel'));
				await framesUntil(() => !get('panel').hasAttribute('data-entering'), 2000);
				expect(get('panel').hasAttribute('data-starting-style')).toBe(false);

				toggle();
				await framesUntil(() => !find('panel'), 2000);
			});
		}
	}

	it('of a toast finishes its enter and its exit', async () => {
		css(`[data-toast-root] { transition: opacity 100ms; }
			[data-toast-root][data-starting-style], [data-toast-root][data-ending-style] { opacity: 0; }
			[data-toast-viewport] { display: none !important; }`);
		let manager: ToastManager | undefined;
		await render(ToastTest, { timeout: 0, onManager: (value: ToastManager) => (manager = value) });
		await framesUntil(() => !!manager);
		const toast = () => document.querySelector('[data-toast-root]');

		const id = manager!.add({ title: 'Saved' });
		await framesUntil(() => !!toast());
		await framesUntil(() => !toast()!.hasAttribute('data-entering'), 2000);

		manager!.close(id);
		await framesUntil(() => !toast(), 2000);
	});

	it('that hides in the middle of its exit goes away', async () => {
		css(fade('panel', 'data-starting-style', 'data-ending-style', 300));
		await render(PresenceMotionTest, { surface: 'popover', open: true });
		await framesUntil(() => opacity('panel') === 1, 3000);

		toggle();
		await framesUntil(() => opacity('panel') < 1);
		get('panel').style.setProperty('display', 'none', 'important');

		await framesUntil(() => !find('panel'), 2000);
	});
});
