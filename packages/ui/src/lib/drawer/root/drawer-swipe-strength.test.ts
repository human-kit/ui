import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DrawerTest from './drawer-test.svelte';

const panel = () => document.querySelector<HTMLElement>('[data-drawer-content]')!;
const strength = () => Number(panel().style.getPropertyValue('--drawer-swipe-strength'));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Drawer, the strength of a swipe between snap points', () => {
	let sheet: HTMLStyleElement;

	beforeEach(() => {
		sheet = document.createElement('style');
		sheet.textContent = `[data-drawer-content] {
			translate: 0 calc(var(--drawer-snap-point-offset) + var(--drawer-swipe-movement-y));
			transition: translate calc(var(--drawer-swipe-strength) * 5000ms) linear;
		}
		[data-drawer-content][data-swiping] { transition: none; }`;
		document.head.append(sheet);
	});

	afterEach(() => sheet.remove());

	it('times the move that the swipe started, and not the next one', async () => {
		const snaps: unknown[] = [];
		render(DrawerTest, {
			defaultOpen: true,
			dismissible: false,
			snapPoints: ['100px', '200px'],
			defaultSnapPoint: '200px',
			onSnapPointChange: (point) => snaps.push(point)
		});
		await expect.poll(panel).toBeTruthy();
		await wait(50);

		const { left, top } = panel().getBoundingClientRect();
		const base = { bubbles: true, pointerId: 9, pointerType: 'touch', isPrimary: true };
		const at = (step: number) => ({ ...base, clientX: left + 20, clientY: top + 10 + step });
		panel().dispatchEvent(new PointerEvent('pointerdown', { ...at(0), button: 0 }));
		for (const step of [20, 40, 60]) {
			await wait(20);
			window.dispatchEvent(new PointerEvent('pointermove', at(step)));
		}
		window.dispatchEvent(new PointerEvent('pointerup', at(60)));

		await expect.poll(() => snaps).toEqual(['100px']);
		await expect.poll(() => panel().getAnimations().length).toBe(1);
		const duration = Number(panel().getAnimations()[0].effect!.getComputedTiming().duration);
		expect(duration).toBeGreaterThan(1250);
		expect(duration).toBeLessThan(3000);

		await expect.poll(strength).toBe(1);
		expect(panel().getAnimations()[0]?.effect!.getComputedTiming().duration).toBe(duration);
	});

	it('keeps the strength of a swipe that comes directly after another', async () => {
		render(DrawerTest, { defaultOpen: true });
		await expect.poll(panel).toBeTruthy();
		await wait(50);
		const { left, top } = panel().getBoundingClientRect();
		const base = { bubbles: true, pointerId: 9, pointerType: 'touch', isPrimary: true };
		const swipe = (distance: number) => {
			const at = (step: number) => ({ ...base, clientX: left + 20, clientY: top + 10 + step });
			panel().dispatchEvent(new PointerEvent('pointerdown', { ...at(0), button: 0 }));
			window.dispatchEvent(new PointerEvent('pointermove', at(distance)));
			window.dispatchEvent(new PointerEvent('pointerup', at(distance)));
		};

		// The first goes against the closing direction, thus the panel settles.
		swipe(-40);
		swipe(80);
		await expect.poll(() => panel().dataset.state).toBe('closed');
		const flick = strength();
		for (let frame = 0; frame < 3; frame++) {
			await new Promise((resolve) => requestAnimationFrame(resolve));
		}

		expect(flick).toBeLessThan(1);
		expect(strength()).toBe(flick);
	});
});
