import type { Component } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, page, server, userEvent } from 'vitest/browser';
// The place of a panel is in the classes of the demo.
import '../../../app.css';
import ActionSheet from '../../menu/demos/action-sheet.svelte';
import Hero from './hero.svelte';
import Sides from './sides.svelte';
import SnapPoints from './snap-points.svelte';
import TimePickerSheet from '../../timepicker/demos/hero.svelte';

/*
 * A panel that is let go must leave from the finger to the edge of the screen. Where its closed
 * place was added to the drag, it travelled the drag further than that: the part in view was gone
 * in one or two frames.
 */

// Only Chromium can send a real touch and emulate reduced motion here.
const chromium = server.browser === 'chromium';
const devtools = (method: string, params: object) =>
	(cdp() as unknown as { send(method: string, params: object): Promise<unknown> }).send(
		method,
		params
	);

type Side = 'bottom' | 'right';

const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** The part of the panel that is on the screen, in px from the edge that it hangs on. */
const inView = (sheet: HTMLElement, side: Side) =>
	side === 'bottom'
		? window.innerHeight - sheet.getBoundingClientRect().top
		: window.innerWidth - sheet.getBoundingClientRect().left;

async function open(name: string | RegExp) {
	await userEvent.click(page.getByRole('button', { name, exact: true }));
	await expect.poll(panel).not.toBeNull();
	const sheet = panel()!;
	await expect.poll(() => sheet.hasAttribute('data-starting-style')).toBe(false);
	await Promise.all(sheet.getAnimations().map((animation) => animation.finished));
	return sheet;
}

/** A place of the test frame, as the browser outside it takes it. */
function screenPoint(x: number, y: number) {
	const outer = window.frameElement?.getBoundingClientRect();
	const scale = outer ? outer.width / window.innerWidth : 1;
	return { x: (outer?.left ?? 0) + x * scale, y: (outer?.top ?? 0) + y * scale, id: 1 };
}

const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
	devtools('Input.dispatchTouchEvent', {
		type,
		touchPoints: type === 'touchEnd' ? [] : [screenPoint(x, y)]
	});

/** Drags the panel past the half of its size towards its edge, and holds. Returns the release. */
async function drag(sheet: HTMLElement, side: Side) {
	const rect = sheet.getBoundingClientRect();
	const distance = inView(sheet, side) * 0.6;
	const x = side === 'bottom' ? rect.left + rect.width / 2 : rect.left + 20;
	const y = side === 'bottom' ? rect.top + 12 : rect.top + rect.height / 2;
	await touch('touchStart', x, y);
	for (let step = 1; step <= 8; step++) {
		await frame();
		const offset = (distance * step) / 8;
		await touch(
			'touchMove',
			x + (side === 'right' ? offset : 0),
			y + (side === 'bottom' ? offset : 0)
		);
	}
	// A finger that stops and lets go: the slowest exit.
	await new Promise((resolve) => setTimeout(resolve, 200));
	return () => touch('touchEnd');
}

/** Walks the exit at the pace of a 60 Hz screen, and checks what each frame shows of the panel. */
async function expectExitToTheEdge(sheet: HTMLElement, side: Side, from: number) {
	const translate = () =>
		sheet
			.getAnimations()
			.find((animation) => (animation as CSSTransition).transitionProperty === 'translate');
	await expect.poll(translate).toBeDefined();
	const exit = translate()!;
	exit.pause();
	const duration = exit.effect!.getTiming().duration as number;
	const shownAt = (time: number) => {
		exit.currentTime = time;
		return inView(sheet, side);
	};

	const frames: number[] = [];
	for (let time = 0; time < duration; time += 1000 / 60) frames.push(shownAt(time));
	const half = shownAt(duration / 2);
	const end = shownAt(duration - 0.01);
	exit.play();

	// No jump at the start, and each frame further out than the one before.
	expect(Math.abs(frames[0] - from)).toBeLessThan(2);
	const seen = frames.filter((shown) => shown > 1);
	for (let index = 1; index < seen.length; index++) {
		expect(seen[index]).toBeLessThan(seen[index - 1]);
	}
	// It is on the screen for most of its exit, which ends at the edge.
	expect(seen.length).toBeGreaterThan(4);
	expect(half).toBeGreaterThan(1);
	expect(Math.abs(end)).toBeLessThan(1);
}

const demos: [string, Component, string, Side][] = [
	['the bottom sheet', Hero, 'Open drawer', 'bottom'],
	['the side panel', Sides, 'right', 'right'],
	['the action sheet of a menu', ActionSheet, 'Photo actions', 'bottom']
];

describe('a panel of the demos', () => {
	afterEach(async () => {
		if (!chromium) return;
		await devtools('Emulation.setEmulatedMedia', { features: [] });
		await devtools('Emulation.setTouchEmulationEnabled', { enabled: false });
	});

	it.skipIf(!chromium).each(demos)(
		'leaves from the finger to the edge: %s',
		async (_, Demo, trigger, side) => {
			await page.viewport(412, 839);
			await render(Demo);
			const sheet = await open(trigger);
			const release = await drag(sheet, side);
			const from = inView(sheet, side);

			await release();

			await expectExitToTheEdge(sheet, side, from);
			await expect.poll(panel).toBeNull();
		}
	);

	it('leaves from a snap point to the edge', async () => {
		await page.viewport(412, 839);
		await render(SnapPoints);
		const sheet = await open('Open sheet');
		const from = inView(sheet, 'bottom');
		expect(from).toBeLessThan(sheet.getBoundingClientRect().height / 2);

		await userEvent.keyboard('{Escape}');

		await expectExitToTheEdge(sheet, 'bottom', from);
		await expect.poll(panel).toBeNull();
	});

	// The picker is a sheet on a phone only. Its panel has no exit of its own, and the sheet would
	// shrink to its title if the panel went at once.
	it.skipIf(!chromium)('leaves to the edge with its content: a picker sheet', async () => {
		await devtools('Emulation.setTouchEmulationEnabled', { enabled: true });
		await page.viewport(412, 839);
		await render(TimePickerSheet);
		// The default name of the trigger is in the language of the browser.
		const sheet = await open(/choose time|elegir hora|escolher hora/i);
		const from = inView(sheet, 'bottom');

		await userEvent.keyboard('{Escape}');

		await expectExitToTheEdge(sheet, 'bottom', from);
		await expect.poll(panel).toBeNull();
	});

	it.skipIf(!chromium)('fades where it was let go with reduced motion', async () => {
		await devtools('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		await page.viewport(412, 839);
		await render(Hero);
		const sheet = await open('Open drawer');
		const release = await drag(sheet, 'bottom');
		const from = inView(sheet, 'bottom');

		await release();

		await expect.poll(() => Number(getComputedStyle(sheet).opacity)).toBeLessThan(1);
		expect(sheet.getAttribute('data-state')).toBe('closed');
		expect(Math.abs(inView(sheet, 'bottom') - from)).toBeLessThan(2);
		await expect.poll(panel).toBeNull();
	});
});
