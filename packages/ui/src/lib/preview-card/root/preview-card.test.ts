import { describe, expect, it, vi } from 'vitest';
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
		render(PreviewCardTest, { onOpenChange, delay: 200, closeDelay: 150 });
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
		render(PreviewCardTest, { delay: 150 });
		const at = middleOf(trigger('ada'));
		point(trigger('ada'), 'pointerenter', at);
		await wait(30);
		point(trigger('ada'), 'pointerleave', at);
		await wait(250);
		expect(card()).toBeNull();
	});

	it('stays open while the pointer is on the card', async () => {
		render(PreviewCardTest, { delay: 0, closeDelay: 30 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.hover(card()!);
		await wait(500);
		expect(shownName()).toBe('Ada');
		await userEvent.hover(rest());
		await expect.poll(card).toBeNull();
	});

	it('waits for a pointer in the safe area, and closes at once outside of it', async () => {
		render(PreviewCardTest, { delay: 0, closeDelay: 0 });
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
		render(PreviewCardTest, { delay: 0, onLink, onOpenChange });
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
		render(PreviewCardTest, { delay: 0, closeDelay: 0 });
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
		render(PreviewCardTest, { delay: 0, closeDelay: 0 });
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
		render(PreviewCardTest, { delay: 0, closeDelay: 0 });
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
			render(PreviewCardTest, { delay: 0, closeDelay: 0 });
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
		render(PreviewCardTest, { delay: 0, closeDelay: 0 });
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
		render(PreviewCardTest, { delay: 0, onLink });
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
		render(PreviewCardTest, { delay: 50, onOpenChange, cardLink: false });
		button('Before').focus();
		await tabTo(trigger('ada'));
		expect(document.activeElement).toBe(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		await expect.poll(card).toBeNull();
		expect(reasons(onOpenChange)).toEqual(['focus', 'focus-out']);
	});

	it('goes through the card with Tab, as if it was after its link', async () => {
		render(PreviewCardTest, { delay: 0 });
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
		render(PreviewCardTest, { delay: 0, onOpenChange });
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

	// The press takes the focus away, and from then on only the pointer can hold the card.
	it.each(['its link', 'a link in the card'])(
		'closes with the pointer after a press on its text, with the focus on %s',
		async (from) => {
			const onOpenChange = vi.fn();
			render(PreviewCardTest, { delay: 0, closeDelay: 30, onOpenChange });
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
		render(PreviewCardTest, { delay: 0 });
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
		render(PreviewCardOverlayTest, { overlay });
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
			render(PreviewCardOverlayTest, { overlay });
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
		render(PreviewCardTest, { delay: 0, onOpenChange });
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
		const screen = render(PreviewCardTest, { defaultOpen: true });
		await expect.poll(shownName).toBe('Ada');
		await screen.rerender({ triggerRef: trigger('grace') });
		await expect.poll(shownName).toBe('Grace');
	});

	it('follows a bound value, and lets the consumer stop a change', async () => {
		const screen = render(PreviewCardTest, { open: false, delay: 0 });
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
		const screen = render(PreviewCardTest, { disabled: true, delay: 0, onOpenChange });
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
		const screen = render(PreviewCardTest, { delay: 0 });
		await userEvent.hover(trigger('grace'));
		await expect.poll(shownName).toBe('Grace');
		await screen.rerender({ showGrace: false });
		await expect.poll(card).toBeNull();
	});

	it('is the only open card of the page', async () => {
		render(PreviewCardTest, { defaultOpen: true, triggerRef: null });
		await expect.poll(shownName).toBe('Ada');
		const first = card();
		render(PreviewCardTest, { defaultOpen: true });
		await expect.poll(() => first!.isConnected).toBe(false);
		expect(document.querySelectorAll('[data-preview-card-content]').length).toBe(1);
	});

	it('stays open for a card in it', async () => {
		render(PreviewCardTest, { delay: 0, closeDelay: 30, nested: true });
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
		const screen = render(PreviewCardTest, { delay: 0 });
		await userEvent.hover(trigger('ada'));
		await expect.poll(shownName).toBe('Ada');
		screen.unmount();
		expect(card()).toBeNull();
		point(document, 'pointermove', { x: 1, y: 1 });
		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
	});
});
