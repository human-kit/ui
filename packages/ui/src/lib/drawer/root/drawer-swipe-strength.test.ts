import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DrawerTest from './drawer-test.svelte';
import NestedDrawerTest from './nested-drawer-test.svelte';

const panel = () => document.querySelector<HTMLElement>('[data-drawer-content]')!;
const overlay = () => document.querySelector<HTMLElement>('[data-drawer-overlay]')!;
const strength = (element = panel()) =>
	Number(element.style.getPropertyValue('--drawer-swipe-strength'));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const duration = (element: HTMLElement) =>
	Number(element.getAnimations()[0]?.effect!.getComputedTiming().duration);

/** A drag along the closing axis, and its end. With no `delay`, the speed is infinite. */
async function swipe(
	target: HTMLElement,
	steps: number[],
	{ delay = 0, end = 'pointerup' }: { delay?: number; end?: 'pointerup' | 'pointercancel' } = {}
) {
	const { left, top } = target.getBoundingClientRect();
	const at = (step: number) => ({
		bubbles: true,
		pointerId: 9,
		pointerType: 'touch',
		isPrimary: true,
		clientX: left + 20,
		clientY: top + 10 + step
	});
	target.dispatchEvent(new PointerEvent('pointerdown', { ...at(0), button: 0 }));
	for (const step of steps) {
		if (delay) await wait(delay);
		window.dispatchEvent(new PointerEvent('pointermove', at(step)));
	}
	window.dispatchEvent(new PointerEvent(end, at(steps.at(-1)!)));
}

describe('Drawer, the release of a swipe', () => {
	let sheet: HTMLStyleElement;

	beforeEach(() => {
		sheet = document.createElement('style');
		// The overlay as the docs write it: the drag in the color, the exit in the opacity.
		sheet.textContent = `
			[data-drawer-content] {
				translate: 0 calc(var(--drawer-snap-point-offset) + var(--drawer-swipe-movement-y));
				transition: translate calc(var(--drawer-swipe-strength) * 5000ms) linear;
			}
			[data-drawer-overlay] {
				background-color: rgb(0 0 0 / calc(0.5 * (1 - var(--drawer-swipe-progress))));
				transition: opacity calc(var(--drawer-swipe-strength) * 5000ms) linear, background-color 400ms linear;
			}
			[data-drawer-overlay][data-state='closed'] { opacity: 0; }
			[data-swiping] { transition: none !important; }`;
		document.head.append(sheet);
	});

	afterEach(() => sheet.remove());

	it('times the move to a snap point, and not the next move', async () => {
		const snaps: unknown[] = [];
		await render(DrawerTest, {
			defaultOpen: true,
			dismissible: false,
			snapPoints: ['100px', '200px'],
			defaultSnapPoint: '200px',
			onSnapPointChange: (point) => snaps.push(point)
		});
		await expect.poll(panel).toBeTruthy();
		await wait(50);

		await swipe(panel(), [20, 40, 60], { delay: 20 });

		await expect.poll(() => snaps).toEqual(['100px']);
		await expect.poll(() => panel().getAnimations().length).toBe(1);
		const time = duration(panel());
		expect(time).toBeGreaterThan(1250);
		expect(time).toBeLessThan(3000);

		await expect.poll(() => strength()).toBe(1);
		expect(strength(overlay())).toBe(1);
		expect(duration(panel())).toBe(time);
	});

	it('keeps the strength of a swipe that comes directly after another', async () => {
		await render(DrawerTest, { defaultOpen: true });
		await expect.poll(panel).toBeTruthy();
		await wait(50);

		// The first goes against the closing direction, thus the panel settles.
		void swipe(panel(), [-40]);
		void swipe(panel(), [80]);
		await expect.poll(() => panel().dataset.state).toBe('closed');
		const flick = strength();
		for (let frame = 0; frame < 3; frame++) await nextFrame();

		expect(flick).toBeLessThan(1);
		expect(strength()).toBe(flick);
	});

	it('gives the overlay the strength of the panel, and a new open the strength of 1', async () => {
		const screen = await render(DrawerTest, { defaultOpen: true, modal: false });
		await expect.poll(panel).toBeTruthy();

		void swipe(panel(), [80]);
		await expect.poll(() => overlay().dataset.state).toBe('closed');
		expect(strength()).toBeLessThan(1);
		expect(strength(overlay())).toBe(strength());

		await expect.poll(panel, { timeout: 3000 }).toBeNull();
		(screen.getByRole('button', { name: 'Open Drawer' }).element() as HTMLElement).click();
		await expect.poll(panel).toBeTruthy();
		await nextFrame();
		expect(strength()).toBe(1);
		expect(strength(overlay())).toBe(1);
	});

	it('fades the overlay of a drawer that a swipe closes, and does not cut it', async () => {
		await render(DrawerTest, { defaultOpen: true });
		await expect.poll(panel).toBeTruthy();

		await swipe(panel(), [40, 80, 120], { delay: 20 });

		await expect.poll(() => overlay().dataset.state).toBe('closed');
		const properties = overlay()
			.getAnimations()
			.map((animation) => (animation as CSSTransition).transitionProperty);
		expect(properties).toContain('opacity');
	});

	it('takes the overlay back with its transition when the browser cancels the swipe', async () => {
		await render(DrawerTest, { defaultOpen: true });
		await expect.poll(panel).toBeTruthy();

		const drag = swipe(panel(), [40, 80, 120], { delay: 30, end: 'pointercancel' });
		await expect.poll(() => overlay().hasAttribute('data-swiping')).toBe(true);
		await drag;

		await expect.poll(() => overlay().hasAttribute('data-swiping')).toBe(false);
		expect(overlay().dataset.state).toBe('open');
		expect(strength(overlay())).toBe(1);
		expect(overlay().style.getPropertyValue('--drawer-swipe-progress')).toBe('0');
		const moves = overlay().getAnimations() as CSSTransition[];
		expect(moves.map((move) => move.transitionProperty)).toEqual(['background-color']);
	});

	it('leaves the overlay of the drawer behind alone', async () => {
		const screen = await render(NestedDrawerTest);
		const open = (name: string) =>
			(screen.getByRole('button', { name }).element() as HTMLElement).click();
		const find = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
		open('Open outer');
		await expect.poll(() => find('outer-content')).toBeTruthy();
		open('Open inner');
		await expect.poll(() => find('inner-content')).toBeTruthy();
		await wait(50);
		const [outer, inner] = document.querySelectorAll<HTMLElement>('[data-drawer-overlay]');

		void swipe(find('inner-content')!, [60]);
		await expect.poll(() => inner.dataset.state).toBe('closed');

		expect(strength(inner)).toBeLessThan(1);
		expect(strength(outer)).toBe(1);
		expect(outer.dataset.state).toBe('open');
		expect(outer.hasAttribute('data-swiping')).toBe(false);
		expect(outer.style.getPropertyValue('--drawer-swipe-progress')).toBe('0');
		expect(outer.getAnimations()).toEqual([]);
	});
});
