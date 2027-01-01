import { pressFocusesButtons } from '../test-utils/press-focus.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { clickOutside } from './click-outside.js';
import ClickOutsideTest from './click-outside-test.svelte';

type Kind = 'menu' | 'context-menu' | 'popover' | 'select' | 'dialog' | 'drawer' | 'combobox';

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
const query = (selector: string) => document.querySelector<HTMLElement>(selector);

function center(element: Element) {
	const rect = element.getBoundingClientRect();
	return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
}

const BASE = { bubbles: true, cancelable: true, composed: true };

/** One press with the event order of a mouse: the `mousedown` comes with the `pointerdown`. */
function mousePress(down: Element, up = down, pointerId = 1) {
	const start = { ...BASE, ...center(down), pointerId, pointerType: 'mouse', isPrimary: true };
	const end = { ...BASE, ...center(up), pointerId, pointerType: 'mouse', isPrimary: true };
	down.dispatchEvent(new PointerEvent('pointerdown', start));
	down.dispatchEvent(new MouseEvent('mousedown', start));
	up.dispatchEvent(new PointerEvent('pointerup', end));
	up.dispatchEvent(new MouseEvent('mouseup', end));
}

/** A `click`, as a browser sends it at the end of a press. Returns false when it was canceled. */
function click(target: Element, pointerId = 1, pointerType = 'mouse') {
	const init = { ...BASE, ...center(target), detail: 1, pointerId, pointerType };
	return target.dispatchEvent(new PointerEvent('click', init));
}

/**
 * One tap with the event order of Chrome on Android: the mouse events, and the `mousedown` that
 * dismisses the overlay with them, come after the finger lifts, just before the `click`.
 */
function tap(target: Element, pointerId = 7, downTarget = target) {
	const init = { ...BASE, ...center(target), pointerId, pointerType: 'touch', isPrimary: true };
	target.dispatchEvent(new PointerEvent('pointerdown', init));
	target.dispatchEvent(new PointerEvent('pointerup', init));
	downTarget.dispatchEvent(new MouseEvent('mousedown', { ...init, detail: 1 }));
	downTarget.dispatchEvent(new MouseEvent('mouseup', { ...init, detail: 1 }));
	return click(target, pointerId, 'touch');
}

describe('clickOutside: the press that dismisses', () => {
	const nodes: HTMLElement[] = [];
	const destroys: (() => void)[] = [];

	afterEach(async () => {
		destroys.splice(0).forEach((destroy) => destroy());
		nodes.splice(0).forEach((node) => node.remove());
		// Let a pending guard end before the next test.
		await nextFrame();
	});

	function setup(options: { consumePress?: boolean; handler?: () => void | boolean } = {}) {
		const panel = document.createElement('div');
		panel.style.cssText = 'position: fixed; left: 0; top: 0; width: 100px; height: 100px;';
		const outside = document.createElement('button');
		outside.style.cssText = 'position: fixed; left: 300px; top: 300px; width: 80px; height: 30px;';
		const far = document.createElement('div');
		far.style.cssText = 'position: fixed; left: 600px; top: 300px; width: 80px; height: 30px;';
		nodes.push(panel, outside, far);
		document.body.append(panel, outside, far);
		const handler = vi.fn(options.handler ?? (() => {}));
		const onClick = vi.fn();
		outside.addEventListener('click', onClick);
		const action = clickOutside(panel, { handler, consumePress: options.consumePress });
		destroys.push(() => action.destroy());
		return { outside, far, handler, onClick };
	}

	it('takes the click of a mouse press that dismisses, and only that click', async () => {
		const { outside, handler, onClick } = setup();
		mousePress(outside);
		expect(handler).toHaveBeenCalledTimes(1);
		expect(click(outside)).toBe(false);
		expect(onClick).not.toHaveBeenCalled();

		// The guard is gone: the same click again goes through.
		expect(click(outside)).toBe(true);
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it('takes the click of a tap whose mouse events come after the finger lifts', () => {
		const { outside, onClick } = setup();
		expect(tap(outside)).toBe(false);
		expect(onClick).not.toHaveBeenCalled();
	});

	it('takes the click when the browser gives it no pointer data', () => {
		const { outside, onClick } = setup();
		const at = { ...BASE, ...center(outside), detail: 1 };
		outside.dispatchEvent(new MouseEvent('mousedown', at));
		outside.dispatchEvent(new MouseEvent('mouseup', at));
		expect(outside.dispatchEvent(new MouseEvent('click', at))).toBe(false);
		expect(onClick).not.toHaveBeenCalled();
	});

	it('lets a click of a different pointer go through', () => {
		const { outside, onClick } = setup();
		mousePress(outside, outside, 1);
		expect(click(outside, 2)).toBe(true);
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it('lets the click of a drag go through, and leaves no guard after it', async () => {
		const { outside, far, onClick } = setup();
		// The drag starts on the button and ends far away. Its click lands far away.
		mousePress(outside, far);
		expect(click(far)).toBe(true);

		// A drag that ends with no click: one frame later, a click on the start goes through.
		mousePress(outside, far);
		await nextFrame();
		await nextFrame();
		expect(click(outside)).toBe(true);
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it('leaves no guard after a canceled press', async () => {
		const { outside, onClick } = setup();
		const init = { ...BASE, ...center(outside), pointerId: 1, pointerType: 'mouse' };
		outside.dispatchEvent(new PointerEvent('pointerdown', init));
		outside.dispatchEvent(new MouseEvent('mousedown', init));
		outside.dispatchEvent(new PointerEvent('pointercancel', init));
		await nextFrame();
		await nextFrame();
		expect(click(outside)).toBe(true);
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it('lets the click through when the press does not dismiss, or with consumePress false', () => {
		const refused = setup({ handler: () => false });
		mousePress(refused.outside);
		expect(click(refused.outside)).toBe(true);
		destroys.splice(0).forEach((destroy) => destroy());

		const kept = setup({ consumePress: false });
		mousePress(kept.outside);
		expect(click(kept.outside)).toBe(true);
	});
});

describe('overlays: the press that dismisses does not act under them', () => {
	afterEach(async () => {
		document.querySelectorAll('[inert]').forEach((element) => element.removeAttribute('inert'));
		// A panel in its exit phase can stay in the portal after the test.
		document.querySelectorAll('[data-hk-portal]').forEach((portal) => portal.remove());
		await nextFrame();
	});

	const panelSelector: Record<Kind, string> = {
		menu: '[role="menu"][data-state="open"]',
		'context-menu': '[role="menu"][data-state="open"]',
		popover: '[role="dialog"]',
		select: '[role="listbox"]',
		dialog: '[role="dialog"]',
		drawer: '[data-testid="drawer-content"][data-state="open"]',
		combobox: '[role="listbox"]'
	};

	async function open(kind: Kind, props: Record<string, unknown> = {}) {
		const onUnderneathClick = vi.fn();
		const onOpenChange = vi.fn();
		const onAction = vi.fn();
		const onSurfaceClick = vi.fn();
		const screen = await render(ClickOutsideTest, {
			kind,
			onUnderneathClick,
			onOpenChange,
			onAction,
			onSurfaceClick,
			...props
		});
		// Keep the real cursor away from the overlay and from the elements under test.
		await userEvent.hover(document.body, { position: { x: 1, y: 1 } });
		if (kind === 'context-menu') {
			await userEvent.click(screen.getByTestId('surface-button'), { button: 'right' });
		} else {
			await screen.getByTestId('trigger').click();
		}
		await expect.poll(() => query(panelSelector[kind])).toBeTruthy();
		onOpenChange.mockClear();
		const underneath = screen.getByTestId('underneath').element() as HTMLElement;
		const link = screen.getByTestId('underneath-link').element() as HTMLElement;
		return { screen, underneath, link, onUnderneathClick, onOpenChange, onAction, onSurfaceClick };
	}

	it.each(['menu', 'select'] as const)(
		'%s: a mouse press on a button under it closes it and does not press the button',
		async (kind) => {
			const focusesButtons = await pressFocusesButtons();
			const { screen, underneath, onUnderneathClick } = await open(kind);
			await userEvent.click(underneath);
			await expect.poll(() => query(panelSelector[kind])).toBeNull();
			expect(onUnderneathClick).not.toHaveBeenCalled();
			// The focus goes where the press put it. Safari does not focus a pressed button, and the
			// focus goes back to the trigger in the next frame, as it does for a press on nothing.
			await expect
				.poll(() => document.activeElement)
				.toBe(focusesButtons ? underneath : screen.getByTestId('trigger').element());

			await userEvent.click(underneath);
			expect(onUnderneathClick).toHaveBeenCalledTimes(1);
		}
	);

	it.each(['menu', 'context-menu', 'popover', 'select', 'dialog', 'drawer'] as const)(
		'%s: a tap on a button under it closes it and does not press the button',
		async (kind) => {
			const { underneath, onUnderneathClick } = await open(kind);
			expect(tap(underneath)).toBe(false);
			await expect.poll(() => query(panelSelector[kind])).toBeNull();
			expect(onUnderneathClick).not.toHaveBeenCalled();

			await nextFrame();
			expect(tap(underneath, 8)).toBe(true);
			expect(onUnderneathClick).toHaveBeenCalledTimes(1);
		}
	);

	it('menu: a tap on a card link under it does not follow the link', async () => {
		const { link, onUnderneathClick } = await open('menu');
		const hash = location.hash;
		expect(tap(link)).toBe(false);
		await expect.poll(() => query(panelSelector.menu)).toBeNull();
		expect(onUnderneathClick).not.toHaveBeenCalled();
		expect(location.hash).toBe(hash);
	});

	it('dialog: a tap on the backdrop does not reach the button under it after the close', async () => {
		const { underneath, onUnderneathClick } = await open('dialog');
		// The `mousedown` lands on the backdrop and closes the dialog. Without the backdrop, the
		// `click` of the same tap then lands on what is under it.
		expect(tap(underneath, 7, query('[data-testid="overlay"]')!)).toBe(false);
		await expect.poll(() => query(panelSelector.dialog)).toBeNull();
		expect(onUnderneathClick).not.toHaveBeenCalled();
	});

	it('context menu: a left press on its own surface closes it and does not press there', async () => {
		const { screen, onSurfaceClick } = await open('context-menu');
		// The menu opens under the pointer and covers the surface: the press is made by hand.
		const surfaceButton = screen.getByTestId('surface-button').element();
		mousePress(surfaceButton);
		expect(click(surfaceButton)).toBe(false);
		await expect.poll(() => query(panelSelector['context-menu'])).toBeNull();
		expect(onSurfaceClick).not.toHaveBeenCalled();
	});

	it.each([
		['popover', { nonModal: true }],
		['drawer', { modal: false }],
		['combobox', {}]
	] as const)('%s in the non-modal mode lets the press through', async (kind, props) => {
		const { underneath, onUnderneathClick } = await open(kind, props);
		await userEvent.click(underneath);
		await expect.poll(() => query(panelSelector[kind])).toBeNull();
		expect(onUnderneathClick).toHaveBeenCalledTimes(1);
	});

	it.each(['menu', 'popover', 'select', 'dialog'] as const)(
		'%s: a close with Escape leaves the next press alone',
		async (kind) => {
			const { underneath, onUnderneathClick } = await open(kind);
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => query(panelSelector[kind])).toBeNull();
			expect(tap(underneath)).toBe(true);
			expect(onUnderneathClick).toHaveBeenCalledTimes(1);
		}
	);

	// A modal popover makes its trigger inert, thus the popover is non-modal here.
	it.each([
		['menu', {}],
		['popover', { nonModal: true }],
		['select', {}]
	] as const)(
		'%s: a press on the trigger closes it once and does not open it again',
		async (kind, props) => {
			const { screen, onOpenChange } = await open(kind, props);
			const trigger = screen.getByTestId('trigger');
			await trigger.click();
			await expect.poll(() => query(panelSelector[kind])).toBeNull();
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(query(panelSelector[kind])).toBeNull();
			expect(onOpenChange.mock.calls).toEqual([[false]]);

			await trigger.click();
			await expect.poll(() => query(panelSelector[kind])).toBeTruthy();
		}
	);

	it('menu: a press on the parent menu closes the submenu and acts on the item there', async () => {
		const { screen, onAction } = await open('menu', { withSubmenu: true });
		await screen.getByRole('menuitem', { name: 'More actions' }).click();
		await expect.poll(() => document.querySelectorAll(panelSelector.menu).length).toBe(2);

		await screen.getByRole('menuitem', { name: 'Edit' }).click();
		await expect.poll(() => onAction).toHaveBeenCalledWith('edit');
	});
});
