import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	button,
	card,
	middleOf,
	point,
	restCursor,
	tabTo,
	shownName,
	trigger,
	wait
} from '../../test-utils/preview-card.js';
import type { PreviewCardOpenChangeDetails } from './context.svelte.js';
import PreviewCardOverlayTest from './preview-card-overlay-test.svelte';
import PreviewCardTest from './preview-card-test.svelte';

const rest = restCursor();

const reasons = (spy: ReturnType<typeof vi.fn>) =>
	spy.mock.calls.map(([, details]) => (details as PreviewCardOpenChangeDetails).reason);

describe('PreviewCard pointer', () => {
	it('opens after the delay and closes after the other one', async () => {
		const onOpenChange = vi.fn();
		await render(PreviewCardTest, { onOpenChange, delay: 200, closeDelay: 150 });
		await userEvent.hover(trigger('ada'));
		expect(card()).toBeNull();
		await expect.poll(shownName).toBe('Ada');
		expect(await axeViolations()).toBe('');
		await userEvent.hover(rest());
		expect(shownName()).toBe('Ada');
		await expect.poll(card).toBeNull();
		expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true, false]);
		expect(reasons(onOpenChange)).toEqual(['hover', 'hover-out']);
		expect(onOpenChange.mock.calls[0][1].trigger).toBe(trigger('ada'));
	});

	it('does not open for a pointer that only goes over the link', async () => {
		await render(PreviewCardTest, { delay: 150 });
		const at = middleOf(trigger('ada'));
		point(trigger('ada'), 'pointerenter', at);
		await wait(30);
		point(trigger('ada'), 'pointerleave', at);
		await wait(250);
		expect(card()).toBeNull();
	});

	it('stays open while the pointer is on the card', async () => {
		await render(PreviewCardTest, { delay: 0, closeDelay: 30 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.hover(card()!);
		await wait(500);
		expect(shownName()).toBe('Ada');
		await userEvent.hover(rest());
		await expect.poll(card).toBeNull();
	});

	it('waits for a pointer in the safe area, and closes at once outside of it', async () => {
		await render(PreviewCardTest, { delay: 0, closeDelay: 0 });
		const link = trigger('ada');
		point(link, 'pointerenter', middleOf(link));
		await expect.poll(shownName).toBe('Ada');
		await expect.poll(() => card()!.dataset.placement).toBe('bottom');
		const { bottom } = link.getBoundingClientRect();
		const { x } = middleOf(link);
		point(link, 'pointerleave', { x, y: bottom });
		point(document, 'pointermove', { x, y: bottom + 4 });
		await wait(150);
		expect(shownName()).toBe('Ada');
		point(document, 'pointermove', { x, y: bottom - 60 });
		await expect.poll(card).toBeNull();
	});

	it('closes on a press, and does not open again until the pointer comes back', async () => {
		const onLink = vi.fn();
		const onOpenChange = vi.fn();
		await render(PreviewCardTest, { delay: 0, onLink, onOpenChange });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.click(trigger('ada'));
		await expect.poll(card).toBeNull();
		expect(onLink).toHaveBeenCalledOnce();
		expect(reasons(onOpenChange)).toEqual(['hover', 'trigger-press']);
		await wait(100);
		expect(card()).toBeNull();
		await userEvent.hover(rest());
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
	});

	it('stays open while a drag that selects its text goes out of the card', async () => {
		await render(PreviewCardTest, { delay: 0, closeDelay: 0 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.hover(card()!);
		const out = { bubbles: false, pointerType: 'mouse', buttons: 1 };
		card()!.dispatchEvent(new PointerEvent('pointerleave', out));
		// The button is still down: a move closes nothing.
		const held = { bubbles: true, pointerType: 'mouse', buttons: 1 };
		document.body.dispatchEvent(new PointerEvent('pointermove', held));
		await wait(100);
		expect(shownName()).toBe('Ada');
		point(document, 'pointerup', { x: 0, y: 0 });
		await expect.poll(card).toBeNull();
	});

	// The events of Firefox for a drag of the selected text: the press is canceled before the pointer
	// leaves, no `pointerup` comes, and an enter can follow the leave while the button is down.
	it.each([
		['', ['pointercancel', 'pointerleave']],
		[', also after an enter in the middle', ['pointercancel', 'pointerleave', 'pointerenter']]
	])('closes after a drag that takes its selected text away%s', async (_, events) => {
		await render(PreviewCardTest, { delay: 0, closeDelay: 0 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.hover(card()!);
		for (const type of events) {
			const bubbles = type === 'pointercancel';
			const init = { bubbles, pointerType: 'mouse', buttons: 1 };
			card()!.dispatchEvent(new PointerEvent(type, init));
		}
		await wait(100);
		expect(shownName()).toBe('Ada');
		// The first move after the release.
		point(document.body, 'pointermove', { x: 0, y: 0 });
		await expect.poll(card).toBeNull();
	});

	it('stays open for a move with no button on itself or on its link', async () => {
		await render(PreviewCardTest, { delay: 0, closeDelay: 0 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.hover(card()!);
		point(card()!.querySelector('strong')!, 'pointermove', { x: 0, y: 0 });
		point(trigger('ada'), 'pointermove', { x: 0, y: 0 });
		await wait(100);
		expect(shownName()).toBe('Ada');
	});

	// A part that is keyed by the place of the pointer is out of the page before the card reads the
	// move: the browser runs the changes of the page between two listeners.
	it.each(['card', 'link'])(
		'stays open when a part of its %s draws itself again under the pointer',
		async (where) => {
			await render(PreviewCardTest, { delay: 0, closeDelay: 0 });
			await userEvent.hover(trigger('ada'));
			await expect.poll(shownName).toBe('Ada');
			await userEvent.hover(card()!);
			const part = document.createElement('span');
			(where === 'card' ? card()! : trigger('ada')).append(part);
			part.addEventListener('pointermove', () => part.remove());
			point(part, 'pointermove', { x: 0, y: 0 });
			await wait(100);
			expect(shownName()).toBe('Ada');
		}
	);

	// Firefox sends such a move to the document for a part of an SVG.
	it('leaves a move to the document to the next one', async () => {
		await render(PreviewCardTest, { delay: 0, closeDelay: 0 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.hover(card()!);
		point(document, 'pointermove', { x: 0, y: 0 });
		await wait(100);
		expect(shownName()).toBe('Ada');
		point(document.body, 'pointermove', { x: 0, y: 0 });
		await expect.poll(card).toBeNull();
	});

	it('does nothing for a touch: the tap follows the link', async () => {
		const onLink = vi.fn();
		await render(PreviewCardTest, { delay: 0, onLink });
		const link = trigger('ada');
		const at = middleOf(link);
		point(link, 'pointerenter', at, 'touch');
		point(link, 'pointerdown', at, 'touch');
		await wait(600);
		point(link, 'pointerup', at, 'touch');
		link.click();
		await wait(50);
		expect(card()).toBeNull();
		expect(onLink).toHaveBeenCalledOnce();
	});
});

describe('PreviewCard keyboard', () => {
	it('opens for a focus from the keyboard, and closes when the focus leaves', async () => {
		const onOpenChange = vi.fn();
		await render(PreviewCardTest, { delay: 50, onOpenChange, cardLink: false });
		button('Before').focus();
		await tabTo(trigger('ada'));
		expect(document.activeElement).toBe(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		await expect.poll(card).toBeNull();
		expect(reasons(onOpenChange)).toEqual(['focus', 'focus-out']);
	});

	it('goes through the card with Tab, as if it was after its link', async () => {
		await render(PreviewCardTest, { delay: 0 });
		button('Before').focus();
		await tabTo(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement?.textContent).toBe('More about Ada');
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(document.activeElement).toBe(trigger('ada'));
		await userEvent.keyboard('{Tab}{Tab}');
		expect(document.activeElement).toBe(button('Follow'));
		await tabTo(trigger('grace'));
		expect(document.activeElement).toBe(trigger('grace'));
		await expect.poll(shownName).toBe('Grace');
	});

	it('closes on Escape, gives the focus back, and does not open again', async () => {
		const onOpenChange = vi.fn();
		await render(PreviewCardTest, { delay: 0, onOpenChange });
		button('Before').focus();
		await tabTo(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.keyboard('{Tab}{Escape}');
		await expect.poll(card).toBeNull();
		expect(document.activeElement).toBe(trigger('ada'));
		await wait(100);
		expect(card()).toBeNull();
		expect(reasons(onOpenChange)).toEqual(['focus', 'escape-key']);
	});

	it('leaves the Escape key to the page when the page keeps the card open', async () => {
		let keep = true;
		await render(PreviewCardTest, {
			defaultOpen: true,
			onOpenChange: (_, details) => keep && details.cancel()
		});
		await expect.poll(shownName).toBe('Ada');
		const escape = () => {
			const event = new KeyboardEvent('keydown', {
				key: 'Escape',
				bubbles: true,
				cancelable: true
			});
			document.body.dispatchEvent(event);
			return event.defaultPrevented;
		};
		expect(escape()).toBe(false);
		expect(shownName()).toBe('Ada');
		keep = false;
		expect(escape()).toBe(true);
		await expect.poll(card).toBeNull();
	});

	// The pointer can rest on a link while the user types: that `Escape` is for the text.
	it('stays open for the Escape of an IME composition', async () => {
		await render(PreviewCardTest, { delay: 0 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
			const event = new KeyboardEvent('keydown', {
				key: 'Escape',
				bubbles: true,
				cancelable: true,
				...init
			});
			document.dispatchEvent(event);
			expect(event.defaultPrevented, JSON.stringify(init)).toBe(false);
		}
		await wait(50);
		expect(shownName()).toBe('Ada');
		await userEvent.keyboard('{Escape}');
		await expect.poll(card).toBeNull();
	});

	// The press takes the focus away, and from then on only the pointer can hold the card.
	it.each(['its link', 'a link in the card'])(
		'closes with the pointer after a press on its text, with the focus on %s',
		async (from) => {
			const onOpenChange = vi.fn();
			await render(PreviewCardTest, { delay: 0, closeDelay: 30, onOpenChange });
			button('Before').focus();
			await tabTo(trigger('ada'));
			await expect.poll(shownName).toBe('Ada');
			if (from !== 'its link') await userEvent.keyboard('{Tab}');
			await userEvent.click(card()!.querySelector('[data-role]')!);
			await wait(100);
			expect(shownName()).toBe('Ada');
			expect(document.activeElement).toBe(document.body);
			await userEvent.click(rest());
			await expect.poll(card).toBeNull();
			expect(reasons(onOpenChange)).toEqual(['focus', 'hover-out']);
		}
	);

	it('does not open for a focus that comes after a press', async () => {
		await render(PreviewCardTest, { delay: 0 });
		await userEvent.click(button('Before'));
		trigger('ada').focus();
		await wait(100);
		expect(card()).toBeNull();
	});

	// The user goes to the link with the keyboard, and closes the overlay with the mouse.
	it.each([
		['dialog', 'its close button', 'Close'],
		['dialog', 'a button of the application', 'Save'],
		['dialog', 'a press outside', null],
		['menu', 'an item', 'Save'],
		['menu', 'a press outside', null],
		['native', 'a button of the application', 'Save']
	] as const)('stays closed when a %s gives the focus back after %s', async (overlay, _, name) => {
		await render(PreviewCardOverlayTest, { overlay });
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(button('Before'));
		await tabTo(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.keyboard('{Enter}');
		await expect.poll(card).toBeNull();
		const inside = () =>
			Array.from(document.querySelectorAll<HTMLElement>('[role=menuitem], button')).find(
				(element) => element.textContent?.trim() === 'Save'
			);
		await expect.poll(() => inside()?.getClientRects().length).toBeGreaterThan(0);
		await expect.poll(() => document.activeElement).not.toBe(trigger('ada'));
		if (name === 'Save') await userEvent.click(inside()!);
		else if (name) await userEvent.click(button(name));
		else await userEvent.click(rest(), { force: true });
		await expect.poll(() => document.activeElement).toBe(trigger('ada'));
		await wait(100);
		expect(card()).toBeNull();
	});

	it.each(['dialog', 'drawer', 'menu', 'popover'] as const)(
		'stays closed when a %s gives the focus back after Escape, and opens for the next Tab',
		async (overlay) => {
			await render(PreviewCardOverlayTest, { overlay });
			await userEvent.keyboard('{Tab}');
			await tabTo(trigger('ada'));
			await expect.poll(shownName).toBe('Ada');
			await userEvent.keyboard('{Enter}');
			await expect.poll(card).toBeNull();
			await expect.poll(() => document.activeElement).not.toBe(trigger('ada'));
			await wait(100);
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.activeElement).toBe(trigger('ada'));
			await wait(100);
			expect(card()).toBeNull();
			// The ring still shows where the keyboard is.
			expect(trigger('ada').matches(':focus-visible')).toBe(true);
			await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
			expect(document.activeElement).toBe(button('Before'));
			await tabTo(trigger('ada'));
			await expect.poll(shownName).toBe('Ada');
		}
	);
});

describe('PreviewCard state', () => {
	it('is one card for many links, with the payload of each one', async () => {
		const onOpenChange = vi.fn();
		await render(PreviewCardTest, { delay: 0, onOpenChange });
		point(trigger('ada'), 'pointerenter', middleOf(trigger('ada')));
		await expect.poll(shownName).toBe('Ada');
		const node = card();
		const { top } = trigger('ada').getBoundingClientRect();
		point(trigger('ada'), 'pointerleave', middleOf(trigger('ada')));
		point(document, 'pointermove', { x: 0, y: top - 40 });
		point(trigger('grace'), 'pointerenter', middleOf(trigger('grace')));
		await expect.poll(shownName).toBe('Grace');
		expect(card()).toBe(node);
		expect(trigger('ada').dataset.state).toBe('closed');
		expect(trigger('grace').dataset.state).toBe('open');
		expect(onOpenChange).toHaveBeenCalledTimes(1);
	});

	it('opens for the first link by default, or for the one that you give', async () => {
		const screen = await render(PreviewCardTest, { defaultOpen: true });
		await expect.poll(shownName).toBe('Ada');
		await screen.rerender({ triggerRef: trigger('grace') });
		await expect.poll(shownName).toBe('Grace');
	});

	it('follows a bound value, and lets the consumer stop a change', async () => {
		const screen = await render(PreviewCardTest, { open: false, delay: 0 });
		expect(card()).toBeNull();
		await screen.rerender({ open: true });
		await expect.poll(shownName).toBe('Ada');
		await screen.rerender({ open: false });
		await expect.poll(card).toBeNull();
		await screen.rerender({
			onOpenChange: (_open: boolean, details: PreviewCardOpenChangeDetails) => details.cancel()
		});
		await userEvent.hover(trigger('ada'));
		await wait(100);
		expect(card()).toBeNull();
	});

	it('stays closed while it is disabled, and closes when it turns disabled', async () => {
		const onOpenChange = vi.fn();
		const screen = await render(PreviewCardTest, { disabled: true, delay: 0, onOpenChange });
		await userEvent.hover(trigger('ada'));
		await wait(50);
		expect(card()).toBeNull();
		await userEvent.hover(rest());
		await screen.rerender({ disabled: false });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await screen.rerender({ disabled: true });
		await expect.poll(card).toBeNull();
		expect(reasons(onOpenChange)).toEqual(['hover', 'disabled']);
	});

	it('closes when its link goes away', async () => {
		const screen = await render(PreviewCardTest, { delay: 0 });
		await userEvent.hover(trigger('grace'));
		await expect.poll(shownName).toBe('Grace');
		await screen.rerender({ showGrace: false });
		await expect.poll(card).toBeNull();
	});

	it('is the only open card of the page', async () => {
		await render(PreviewCardTest, { defaultOpen: true, triggerRef: null });
		await expect.poll(shownName).toBe('Ada');
		const first = card();
		await render(PreviewCardTest, { defaultOpen: true });
		await expect.poll(() => first!.isConnected).toBe(false);
		expect(document.querySelectorAll('[data-preview-card-content]').length).toBe(1);
	});

	it('stays open for a card in it', async () => {
		await render(PreviewCardTest, { delay: 0, closeDelay: 30, nested: true });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.hover(trigger('navy'));
		const nested = () => document.querySelector('[data-nested]');
		await expect.poll(nested).not.toBeNull();
		await userEvent.hover(nested()!);
		await wait(500);
		expect(nested()).not.toBeNull();
		expect(shownName()).toBe('Ada');
		await userEvent.keyboard('{Escape}');
		await expect.poll(nested).toBeNull();
		expect(shownName()).toBe('Ada');
		await userEvent.keyboard('{Escape}');
		await expect.poll(card).toBeNull();
	});

	it('leaves nothing in the page after an unmount', async () => {
		const screen = await render(PreviewCardTest, { delay: 0 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		screen.unmount();
		expect(card()).toBeNull();
		point(document, 'pointermove', { x: 1, y: 1 });
		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
	});
});

describe('PreviewCard that leaves the page', () => {
	const errors: string[] = [];
	const onError = (event: ErrorEvent) => {
		errors.push(event.message);
		event.preventDefault();
	};

	beforeEach(() => {
		errors.length = 0;
		window.addEventListener('error', onError);
		vi.spyOn(console, 'warn');
	});
	afterEach(() => {
		window.removeEventListener('error', onError);
		expect(console.warn).not.toHaveBeenCalledWith(
			expect.stringContaining('derived_inert'),
			expect.anything(),
			expect.anything()
		);
		vi.restoreAllMocks();
	});

	// What `Tab` does, also where WebKit goes over the links.
	const focusByKeyboard = (element: HTMLElement) => {
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
		element.focus();
	};

	const open = async (from: 'link' | 'card' | 'pointer', props: Record<string, unknown> = {}) => {
		const onOpenChange = vi.fn();
		const screen = await render(PreviewCardTest, { delay: 0, onOpenChange, ...props });
		if (from === 'pointer') await userEvent.hover(trigger('grace'));
		else focusByKeyboard(trigger('grace'));
		await expect.poll(shownName).toBe('Grace');
		if (from === 'card') card()!.querySelector('a')!.focus();
		onOpenChange.mockClear();
		return { screen, onOpenChange };
	};

	it.each(['link', 'card', 'pointer'] as const)(
		'closes one time when its link goes away, opened by the %s',
		async (from) => {
			const { screen, onOpenChange } = await open(from);
			await screen.rerender({ showGrace: false });
			await expect.poll(card).toBeNull();
			await wait(50);
			expect(reasons(onOpenChange)).toEqual(['hover-out']);
			expect(errors).toEqual([]);
		}
	);

	it('only asks, one time, when the card is controlled', async () => {
		const { screen, onOpenChange } = await open('link', {
			open: true,
			onOpenChange: undefined
		});
		const asked = vi.fn((_open: boolean, details: PreviewCardOpenChangeDetails) =>
			details.cancel()
		);
		await screen.rerender({ onOpenChange: asked });
		await screen.rerender({ showGrace: false });
		await wait(50);
		expect(reasons(asked)).toEqual(['hover-out']);
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(errors).toEqual([]);
	});

	it.each(['link', 'card', 'pointer'] as const)(
		'sends nothing when the whole card goes, opened by the %s',
		async (from) => {
			const { screen, onOpenChange } = await open(from);
			screen.unmount();
			await wait(50);
			expect(onOpenChange).not.toHaveBeenCalled();
			expect(errors).toEqual([]);
		}
	);

	it('closes and opens again when a script takes the focus away and gives it back at once', async () => {
		const { onOpenChange } = await open('link');
		trigger('grace').blur();
		focusByKeyboard(trigger('grace'));
		await wait(50);
		expect(reasons(onOpenChange)).toEqual(['focus-out', 'focus']);
		expect(shownName()).toBe('Grace');
	});

	it.each(['focus', 'pointer'])(
		'does not open for a link that left while the delay of the %s ran',
		async (from) => {
			const onOpenChange = vi.fn();
			const screen = await render(PreviewCardTest, { delay: 150, onOpenChange });
			if (from === 'pointer') await userEvent.hover(trigger('grace'));
			else focusByKeyboard(trigger('grace'));
			await screen.rerender({ showGrace: false });
			await wait(250);
			expect(onOpenChange).not.toHaveBeenCalled();
			expect(card()).toBeNull();
			expect(errors).toEqual([]);
		}
	);
});
