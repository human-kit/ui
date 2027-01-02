import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server, userEvent } from 'vitest/browser';
import { tick } from 'svelte';
import ReleaseTest from './page-release-test.svelte';

const nativeFocus = HTMLElement.prototype.focus;

const button = (name: string) =>
	Array.from(document.querySelectorAll('button')).find(
		(element) => element.textContent?.trim() === name
	)!;
const field = (name: string) => document.querySelector<HTMLInputElement>(`[aria-label="${name}"]`)!;
const panel = (name: string) =>
	document.querySelector<HTMLElement>(`[role="dialog"][aria-label="${name}"]`);
const main = () => document.querySelector('main')!;
const isPageInert = () => button('Button of the page').closest('[inert]') !== null;

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function open(layer: 'dialog' | 'drawer' | 'popover') {
	await userEvent.click(button(`Open ${layer}`));
	await expect.poll(isPageInert).toBe(true);
	await expect.poll(() => panel(`The ${layer}`)!.contains(document.activeElement)).toBe(true);
	await entered(panel(`The ${layer}`)!);
}

// A close in the middle of the enter turns the transition back: the exit is then as short as the
// part of the enter that ran.
async function entered(element: HTMLElement) {
	await Promise.all(element.getAnimations().map((animation) => animation.finished));
}

/** Writes down each change of `attribute`, with the count of frames that began before it. */
function record(filter: string[]) {
	const changes: { attribute: string; on: Element; value: string | null; frames: number }[] = [];
	let frames = 0;
	let request = requestAnimationFrame(function count() {
		frames += 1;
		request = requestAnimationFrame(count);
	});
	const observer = new MutationObserver((records) => {
		for (const { attributeName, target } of records) {
			const on = target as Element;
			changes.push({
				attribute: attributeName!,
				on,
				value: on.getAttribute(attributeName!),
				frames
			});
		}
	});
	observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: filter });
	return {
		changes,
		stop() {
			observer.disconnect();
			cancelAnimationFrame(request);
		}
	};
}

/** The elements that have the focus, one entry for each change, from the DOM events. */
function recordFocus() {
	const seen: string[] = [];
	const name = (element: EventTarget | null) =>
		element instanceof HTMLElement
			? (element.getAttribute('aria-label') ?? element.textContent?.trim() ?? element.tagName)
			: 'nothing';
	const onFocusIn = (event: FocusEvent) => seen.push(name(event.target));
	const onFocusOut = (event: FocusEvent) => {
		if (!event.relatedTarget) seen.push('nothing');
	};
	document.addEventListener('focusin', onFocusIn);
	document.addEventListener('focusout', onFocusOut);
	return {
		seen,
		stop() {
			document.removeEventListener('focusin', onFocusIn);
			document.removeEventListener('focusout', onFocusOut);
		}
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

const LAYERS = ['dialog', 'drawer', 'popover'] as const;

describe.each(LAYERS)('the page under a modal %s', (layer) => {
	it('gets inert after a painted frame of the enter', async () => {
		await render(ReleaseTest);
		const recorder = record(['inert', 'data-starting-style']);
		await open(layer);
		recorder.stop();

		const started = recorder.changes.find(
			(change) => change.attribute === 'data-starting-style' && change.value === null
		)!;
		const hidden = recorder.changes.find(
			(change) => change.attribute === 'inert' && change.on.contains(main())
		)!;
		expect(started).toBeDefined();
		expect(recorder.changes.indexOf(started)).toBeLessThan(recorder.changes.indexOf(hidden));
		expect(hidden.frames).toBeGreaterThanOrEqual(started.frames);
		expect(hidden.frames).toBeGreaterThan(0);
	});

	it('comes back after a painted frame of the exit, and the panel is inert from then', async () => {
		await render(ReleaseTest);
		await open(layer);
		const element = panel(`The ${layer}`)!;
		const recorder = record(['inert', 'data-exiting']);

		await userEvent.keyboard('{Escape}');
		await expect.poll(isPageInert).toBe(false);
		await expect.poll(() => element.hasAttribute('inert')).toBe(true);
		recorder.stop();

		const exiting = recorder.changes.find((change) => change.attribute === 'data-exiting')!;
		const shown = recorder.changes.find(
			(change) =>
				change.attribute === 'inert' && change.on.contains(main()) && change.value === null
		)!;
		expect(recorder.changes.indexOf(exiting)).toBeLessThan(recorder.changes.indexOf(shown));
		expect(shown.frames).toBeGreaterThan(exiting.frames);
		// The panel is still there: the page did not wait for the end of the exit.
		expect(element.isConnected).toBe(true);
	});

	it('gives the focus to the trigger with no stop on the body, with its ring after a key', async () => {
		await render(ReleaseTest);
		await userEvent.keyboard('{Tab}');
		button(`Open ${layer}`).focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(isPageInert).toBe(true);
		await expect.poll(() => panel(`The ${layer}`)!.contains(document.activeElement)).toBe(true);
		await entered(panel(`The ${layer}`)!);
		const focus = recordFocus();

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.activeElement).toBe(button(`Open ${layer}`));
		await expect.poll(() => panel(`The ${layer}`)).toBeNull();
		focus.stop();

		expect(focus.seen).toEqual([`Open ${layer}`]);
		expect(button(`Open ${layer}`).matches(':focus-visible')).toBe(true);
		expect(HTMLElement.prototype.focus).toBe(nativeFocus);
	});

	// The popover queues its return as it goes, and blurs its panel as it does with no wait.
	it.skipIf(layer === 'popover')(
		'keeps the focus off the body when the exit ends before the page is back',
		async () => {
			await render(ReleaseTest, { motion: false });
			await userEvent.keyboard('{Tab}');
			button(`Open ${layer}`).focus();
			await userEvent.keyboard('{Enter}');
			await expect.poll(isPageInert).toBe(true);
			await expect.poll(() => panel(`The ${layer}`)!.contains(document.activeElement)).toBe(true);
			const focus = recordFocus();

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.activeElement).toBe(button(`Open ${layer}`));
			await expect.poll(() => panel(`The ${layer}`)).toBeNull();
			focus.stop();

			expect(focus.seen).toEqual([`Open ${layer}`]);
		}
	);

	it('gives the focus to the trigger after a press of its close button', async () => {
		await render(ReleaseTest);
		await open(layer);
		await userEvent.click(button(`Close ${layer}`));
		await expect.poll(() => document.activeElement).toBe(button(`Open ${layer}`));
		await expect.poll(() => panel(`The ${layer}`)).toBeNull();
		expect(document.activeElement).toBe(button(`Open ${layer}`));
	});

	it('lets the code of the app focus a field of the page right after the close', async () => {
		const screen = await render(ReleaseTest);
		await open(layer);

		screen.component.closeAll();
		await tick();
		field('Field of the page').focus();

		expect(document.activeElement).toBe(field('Field of the page'));
		expect(HTMLElement.prototype.focus).toBe(nativeFocus);
		// The focus stays there: the return to the trigger does not take it.
		await expect.poll(() => panel(`The ${layer}`)).toBeNull();
		expect(document.activeElement).toBe(field('Field of the page'));
	});

	// A real finger: the press that comes before the frame brings the page back, and its click
	// lands on what was pressed. Frames are stopped, thus nothing else can bring it back.
	it.skipIf(server.browser !== 'chromium' || layer === 'dialog')(
		'takes a tap on the page right after the close',
		async () => {
			await render(ReleaseTest);
			await open(layer);
			vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
			await userEvent.keyboard('{Escape}');
			expect(isPageInert()).toBe(true);

			const target = button('Button of the page');
			const rect = target.getBoundingClientRect();
			await tap(rect.left + rect.width / 2, rect.top + rect.height / 2);

			await expect.poll(() => document.querySelector('output')!.textContent).toBe('1');
		}
	);

	// A popover has no backdrop: there a press in these frames reaches the page.
	it.skipIf(layer === 'popover')(
		'keeps a press off the page before the page is inert',
		async () => {
			await render(ReleaseTest);
			const target = button('Button of the page');

			button(`Open ${layer}`).click();
			await tick();

			expect(isPageInert()).toBe(false);
			const rect = target.getBoundingClientRect();
			const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
			// The backdrop or the layer over it takes the press.
			expect(main().contains(hit)).toBe(false);
		}
	);

	it('keeps Tab and Shift+Tab in the panel before the page is inert', async () => {
		await render(ReleaseTest);
		button(`Open ${layer}`).click();
		await tick();
		expect(isPageInert()).toBe(false);

		for (const keys of ['{Tab}', '{Tab}', '{Tab}', '{Shift>}{Tab}{/Shift}']) {
			await userEvent.keyboard(keys);
			expect(panel(`The ${layer}`)!.contains(document.activeElement)).toBe(true);
		}
	});

	it('stays hidden when it opens again before the page came back', async () => {
		await render(ReleaseTest);
		await open(layer);
		const recorder = record(['inert']);

		await userEvent.keyboard('{Escape}');
		button(`Open ${layer}`).click();
		await expect.poll(() => panel(`The ${layer}`)!.contains(document.activeElement)).toBe(true);
		await frame();
		await frame();
		await frame();
		recorder.stop();

		expect(isPageInert()).toBe(true);
		expect(panel(`The ${layer}`)!.hasAttribute('inert')).toBe(false);
		expect(HTMLElement.prototype.focus).toBe(nativeFocus);
	});

	it('takes the inert of the panel away when it turns back in its exit', async () => {
		await render(ReleaseTest);
		await open(layer);

		const element = panel(`The ${layer}`)!;
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => element.hasAttribute('inert')).toBe(true);
		expect(element.isConnected).toBe(true);
		button(`Open ${layer}`).click();

		await expect.poll(() => element.hasAttribute('inert')).toBe(false);
		await expect.poll(isPageInert).toBe(true);
		await expect.poll(() => element.contains(document.activeElement)).toBe(true);
	});

	it('is never inert when it closes before the first frame', async () => {
		const screen = await render(ReleaseTest);
		const recorder = record(['inert']);

		button(`Open ${layer}`).click();
		await tick();
		screen.component.closeAll();
		await expect.poll(() => panel(`The ${layer}`)).toBeNull();
		await frame();
		await frame();
		recorder.stop();

		expect(recorder.changes.filter((change) => change.on.contains(main()))).toEqual([]);
	});

	it('comes back when it goes away in the middle', async () => {
		const screen = await render(ReleaseTest);
		await open(layer);

		await userEvent.keyboard('{Escape}');
		await screen.unmount();

		expect(document.querySelectorAll('[inert]')).toHaveLength(0);
		await expect.poll(() => HTMLElement.prototype.focus).toBe(nativeFocus);
	});

	it('comes back with no frame, as in a hidden tab', async () => {
		const screen = await render(ReleaseTest);
		await open(layer);
		vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);

		screen.component.closeAll();

		await expect.poll(isPageInert).toBe(false);
		expect(HTMLElement.prototype.focus).toBe(nativeFocus);
	});

	it('comes back at once when the tab is hidden', async () => {
		const screen = await render(ReleaseTest);
		await open(layer);
		vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
		vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);

		screen.component.closeAll();
		await tick();
		await Promise.resolve();

		expect(isPageInert()).toBe(false);
	});

	it('comes back and returns the focus with no transition', async () => {
		await render(ReleaseTest, { motion: false });
		await open(layer);

		await userEvent.keyboard('{Escape}');

		await expect.poll(() => panel(`The ${layer}`)).toBeNull();
		expect(isPageInert()).toBe(false);
		await expect.poll(() => document.activeElement).toBe(button(`Open ${layer}`));
		expect(HTMLElement.prototype.focus).toBe(nativeFocus);
	});

	it('comes back for a press that comes before the frame', async () => {
		await render(ReleaseTest);
		await open(layer);
		vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);

		await userEvent.keyboard('{Escape}');
		expect(isPageInert()).toBe(true);
		window.dispatchEvent(new PointerEvent('pointerdown'));

		expect(isPageInert()).toBe(false);
	});

	// With no motion, and with an exit that a close during the enter makes short, the scroll lock
	// lets go before the focus returns.
	it.for([
		['after the enter', true, true],
		['in the middle of the enter', true, false],
		['with no transition', false, false]
	] as const)('keeps the scroll of the page, closed %s', async ([, motion, waits], context) => {
		// A popover with no transition returns the focus a frame after it goes, and that scrolls to a
		// trigger that the code of the test left out of view.
		if (layer === 'popover' && !motion) context.skip();
		await render(ReleaseTest, { height: 3000, motion });
		window.scrollTo(0, 400);
		button(`Open ${layer}`).click();
		await expect.poll(isPageInert).toBe(true);
		await expect.poll(() => panel(`The ${layer}`)!.contains(document.activeElement)).toBe(true);
		if (waits) await entered(panel(`The ${layer}`)!);
		const top = () => main().getBoundingClientRect().top;
		const atOpen = top();

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => panel(`The ${layer}`)).toBeNull();
		await expect.poll(() => document.activeElement).toBe(button(`Open ${layer}`));
		await frame();

		expect(window.scrollY).toBe(400);
		expect(top()).toBe(atOpen);
		window.scrollTo(0, 0);
	});
});

/** A place of the test frame, as the browser outside it takes it. */
function screenPoint(x: number, y: number) {
	const outer = window.frameElement?.getBoundingClientRect();
	const scale = outer ? outer.width / window.innerWidth : 1;
	return { x: (outer?.left ?? 0) + x * scale, y: (outer?.top ?? 0) + y * scale, id: 1 };
}

// A real touch, through the browser.
const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
	cdp().send('Input.dispatchTouchEvent', {
		type,
		touchPoints: type === 'touchEnd' ? [] : [screenPoint(x, y)]
	});

async function tap(x: number, y: number) {
	await touch('touchStart', x, y);
	await touch('touchEnd');
}

/** Presses the panel, drags it `distance` px towards its edge and holds. Returns the release. */
async function touchDrag(target: HTMLElement, axis: 'x' | 'y', distance: number) {
	const rect = target.getBoundingClientRect();
	const x = rect.left + 20;
	const y = rect.top + 20;
	await touch('touchStart', x, y);
	for (let step = 1; step <= 8; step++) {
		// Not the frame of the window: some tests stop it.
		await new Promise((resolve) => setTimeout(resolve, 16));
		const offset = (distance * step) / 8;
		await touch('touchMove', x + (axis === 'x' ? offset : 0), y + (axis === 'y' ? offset : 0));
	}
	return () => touch('touchEnd');
}

describe.skipIf(server.browser !== 'chromium').each([
	['bottom', 'y'],
	['right', 'x']
] as const)('a swipe that closes a %s drawer', (side, axis) => {
	it('moves the exit on from the finger before the page changes', async () => {
		await render(ReleaseTest, { side });
		await open('drawer');
		const element = panel('The drawer')!;
		const place = () => element.getBoundingClientRect()[axis === 'x' ? 'left' : 'top'];
		const resting = place();

		const release = await touchDrag(element, axis, 150);
		await frame();
		const released = place();
		expect(released - resting).toBeGreaterThan(100);
		const places: number[] = [];
		let request = requestAnimationFrame(function sample() {
			places.push(place());
			request = requestAnimationFrame(sample);
		});
		const recorder = record(['inert', 'data-exiting']);
		let exitAtChange: string | undefined;
		const observer = new MutationObserver(() => {
			// The first change of the page: the exit is in the DOM and its transition runs.
			exitAtChange ??= element
				.getAnimations()
				.map((animation) => (animation as CSSTransition).transitionProperty)
				.join();
		});
		observer.observe(main().parentElement!, { attributeFilter: ['inert'] });

		await release();
		await expect.poll(isPageInert).toBe(false);
		await expect.poll(() => places.at(-1)! - released).toBeGreaterThan(20);
		cancelAnimationFrame(request);
		observer.disconnect();
		recorder.stop();

		expect(element.hasAttribute('data-swipe-dismiss')).toBe(true);
		const exiting = recorder.changes.find((change) => change.attribute === 'data-exiting')!;
		const shown = recorder.changes.find(
			(change) => change.attribute === 'inert' && change.on.contains(main())
		)!;
		expect(shown.frames).toBeGreaterThan(exiting.frames);
		expect(exitAtChange).toBe('translate');
		// From the place of the finger, with no step back.
		expect(places[0]).toBeGreaterThanOrEqual(released - 1);
		for (let i = 1; i < places.length; i++) {
			expect(places[i]).toBeGreaterThanOrEqual(places[i - 1] - 1);
		}
		await expect.poll(() => document.activeElement).toBe(button('Open drawer'));
	});
});

describe('layers that follow each other', () => {
	it('a layer with no trigger returns the focus where the one that it replaced would', async () => {
		await render(ReleaseTest);
		await open('dialog');

		await userEvent.click(button('Go to the search'));
		await expect.poll(() => document.activeElement).toBe(field('Field of the search'));
		await expect.poll(() => panel('The dialog')).toBeNull();
		await userEvent.keyboard('{Escape}');

		await expect.poll(() => document.activeElement).toBe(button('Open dialog'));
	});

	it('a layer with no trigger that opens again before the page is back keeps where to return', async () => {
		const screen = await render(ReleaseTest);
		button('Button of the page').focus();
		screen.component.openSearch();
		await expect.poll(isPageInert).toBe(true);
		await expect.poll(() => document.activeElement).toBe(field('Field of the search'));
		await entered(panel('The search')!);

		vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
		screen.component.closeAll();
		await tick();
		screen.component.openSearch();
		await tick();
		vi.restoreAllMocks();
		await userEvent.keyboard('{Escape}');

		await expect.poll(() => document.activeElement).toBe(button('Button of the page'));
	});

	it('a dialog in a drawer: each one gives back only its own part', async () => {
		await render(ReleaseTest);
		await open('drawer');
		const drawer = panel('The drawer')!;

		await userEvent.click(button('Open inner dialog'));
		await expect.poll(() => drawer.closest('[inert]')).not.toBeNull();
		await userEvent.keyboard('{Escape}');

		await expect.poll(() => drawer.closest('[inert]')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(button('Open inner dialog'));
		expect(isPageInert()).toBe(true);

		await userEvent.keyboard('{Escape}');
		await expect.poll(isPageInert).toBe(false);
		await expect.poll(() => document.activeElement).toBe(button('Open drawer'));
		expect(document.querySelectorAll('[aria-hidden="true"] button')).toHaveLength(0);
	});

	it('the two close in one task', async () => {
		const screen = await render(ReleaseTest);
		await open('drawer');
		await userEvent.click(button('Open inner dialog'));
		await expect.poll(() => panel('The inner dialog')?.contains(document.activeElement)).toBe(true);

		screen.component.closeAll();

		await expect.poll(() => document.querySelectorAll('[role="dialog"]').length).toBe(0);
		expect(document.querySelectorAll('[inert]')).toHaveLength(0);
		await expect.poll(() => document.activeElement).toBe(button('Open drawer'));
		expect(HTMLElement.prototype.focus).toBe(nativeFocus);
	});

	it('a layer that opens in the task in which another closes keeps the focus', async () => {
		await render(ReleaseTest);
		await open('popover');

		await userEvent.click(button('Go to the dialog'));

		await expect.poll(() => panel('The popover')).toBeNull();
		await expect.poll(() => panel('The dialog')!.contains(document.activeElement)).toBe(true);
		await expect.poll(isPageInert).toBe(true);
		await frame();
		await frame();
		expect(panel('The dialog')!.contains(document.activeElement)).toBe(true);
		expect(panel('The dialog')!.closest('[inert]')).toBeNull();

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => panel('The dialog')).toBeNull();
		expect(document.querySelectorAll('[inert]')).toHaveLength(0);
	});
});
