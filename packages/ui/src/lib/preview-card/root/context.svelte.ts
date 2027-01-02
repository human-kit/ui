import { getContext, setContext } from 'svelte';
import { isDismissKey } from '../../internal/composition.js';
import { getFocusableElements } from '../../primitives/focus-trap.js';
import {
	focusWithModality,
	getInteractionModality,
	isFocusFromLibrary,
	shouldShowFocusVisible
} from '../../primitives/input-modality.js';
import { VersionedMap } from '../../primitives/versioned-collections.svelte.js';
import {
	buildSafePolygon,
	isPointInPolygon,
	type Point,
	type Side
} from '../../tooltip/root/safe-polygon.js';

export type PreviewCardOpenReason = 'hover' | 'focus';

export type PreviewCardCloseReason =
	'hover-out' | 'focus-out' | 'escape-key' | 'trigger-press' | 'other-card' | 'disabled';

export type PreviewCardOpenChangeDetails = {
	/** What caused the change. */
	reason: PreviewCardOpenReason | PreviewCardCloseReason;
	/** The event that caused the change. */
	event?: Event;
	/** The trigger that the card opens for, or that it was open for. */
	trigger: HTMLElement | null;
	/** Stops the change. */
	cancel: () => void;
	/** Whether `cancel` ran. */
	readonly isCanceled: boolean;
};

/** A trigger, as its part registers it with the card. */
export type PreviewCardTriggerItem = {
	readonly id: string;
	readonly payload: unknown;
};

type PreviewCardOptions = {
	getOpen: () => boolean;
	setOpen: (open: boolean) => void;
	getTrigger: () => HTMLElement | null;
	setTrigger: (trigger: HTMLElement) => void;
	onOpenChange: (open: boolean, details: PreviewCardOpenChangeDetails) => void;
	getDelay: () => number;
	getCloseDelay: () => number;
	getDisabled: () => boolean;
};

// How long a pointer in the safe area can stay still before the card acts on where it is.
const GAP_STALL_MS = 300;
// After a card closed, the next one opens without the delay for this time.
const SKIP_DELAY_MS = 300;

// One card at most is open on the page.
let openCard: PreviewCardContext | null = null;
let lastCloseAt = -Infinity;
// The last card that opened. After its close, it can still be on the screen, in its exit.
let lastCard: PreviewCardContext | null = null;

/**
 * The state of a preview card: whether it is open and for which trigger, the hover intent with
 * its safe area, and the focus. The card opens for one of its triggers at a time.
 */
export class PreviewCardContext {
	readonly contentId: string;
	readonly parent: PreviewCardContext | null;
	readonly #options: PreviewCardOptions;
	readonly #triggers = new VersionedMap<HTMLElement, PreviewCardTriggerItem>();
	content = $state.raw<HTMLElement | null>(null);
	arrow = $state.raw<HTMLElement | null>(null);
	/** Whether the card shows, or goes, with no motion: one card took the place of another one. */
	isInstant = $state(false);
	/** The line of a trigger with more than one line of text that the pointer came in on. */
	#line = $state(0);

	#timer: ReturnType<typeof setTimeout> | undefined;
	#gap: { polygon: Point[]; event: Event } | null = null;
	/** The pointer left the card with its button down, and the card waits for the release. */
	#drag: AbortController | null = null;
	/** The trigger that the pointer crosses on its way to the card. */
	#crossed: HTMLElement | null = null;
	#isPointerOnContent = false;
	/** Whether the focus holds the card open: the pointer does not close it when it leaves. */
	#hasFocus = false;
	/** After a press, the card stays closed until the pointer leaves the trigger. */
	#isPressed = false;
	/** The close for a `blur` that still waits. */
	#pendingBlur: (() => void) | null = null;
	#isDestroyed = false;

	constructor(id: string, options: PreviewCardOptions, parent: PreviewCardContext | null) {
		this.contentId = id;
		this.#options = options;
		this.parent = parent;
	}

	get isOpen() {
		return this.#options.getOpen();
	}

	/** The trigger of the card: the last one that it opened for, or the first one. */
	readonly trigger = $derived.by<HTMLElement | null>(() => {
		const trigger = this.#options.getTrigger();
		if (trigger && this.#triggers.has(trigger)) return trigger;
		return this.#triggers.keys().next().value ?? null;
	});

	get item(): PreviewCardTriggerItem | undefined {
		return this.trigger ? this.#triggers.get(this.trigger) : undefined;
	}

	/** What the card goes against: the trigger, or one line of it when its text has many lines. */
	readonly anchor = $derived.by(() => {
		const trigger = this.trigger;
		const line = this.#line;
		if (!trigger || trigger.getClientRects().length < 2) return trigger;
		return {
			contextElement: trigger,
			getBoundingClientRect: () => trigger.getClientRects()[line] ?? trigger.getBoundingClientRect()
		};
	});

	register(trigger: HTMLElement, item: PreviewCardTriggerItem) {
		this.#triggers.set(trigger, item);
		return () => {
			// The whole card goes: there is no one to tell.
			const wasShown = !this.#isDestroyed && this.isOpen && this.trigger === trigger;
			this.#triggers.delete(trigger);
			if (!wasShown) return;
			// This is the close. A `blur` that Chromium sent for the trigger on its way out adds none.
			this.#pendingBlur = null;
			this.close('hover-out');
		};
	}

	#report(open: boolean, reason: PreviewCardOpenChangeDetails['reason'], event?: Event) {
		let isCanceled = false;
		this.#options.onOpenChange(open, {
			reason,
			event,
			trigger: this.trigger,
			cancel: () => {
				isCanceled = true;
			},
			get isCanceled() {
				return isCanceled;
			}
		});
		if (!isCanceled) this.#options.setOpen(open);
		return !isCanceled;
	}

	open(trigger: HTMLElement, reason: PreviewCardOpenReason, event: Event, isInstant = false) {
		this.#clearIntent();
		// A trigger can leave while the delay runs.
		if (this.#options.getDisabled() || !this.#triggers.has(trigger)) return;
		const lines = Array.from(trigger.getClientRects());
		const { clientX: x, clientY: y } = event as PointerEvent;
		const line = lines.findIndex(
			(box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
		);
		this.#line = Math.max(line, 0);
		// Between two of its triggers, an open card only moves.
		this.#options.setTrigger(trigger);
		this.isInstant = isInstant && !this.isOpen;
		if (!this.isOpen) this.#report(true, reason, event);
	}

	close(reason: PreviewCardCloseReason, event?: Event) {
		this.#clearIntent();
		if (!this.isOpen) return;
		const trigger = this.trigger;
		const hadFocus = !!this.content?.contains(document.activeElement);
		if (!this.#report(false, reason, event)) return;
		this.#hasFocus = false;
		if (reason !== 'other-card') this.isInstant = false;
		// The focus cannot stay in a card that goes away. It goes back, and opens nothing.
		if (!hadFocus || !trigger || reason === 'focus-out') return;
		focusWithModality(trigger, getInteractionModality());
	}

	#schedule(run: () => void, wait: number) {
		clearTimeout(this.#timer);
		if (wait > 0) this.#timer = setTimeout(run, wait);
		else run();
	}

	#scheduleOpen(trigger: HTMLElement, reason: PreviewCardOpenReason, event: Event) {
		const isNext = openCard !== null || Date.now() - lastCloseAt < SKIP_DELAY_MS;
		this.#schedule(
			() => this.open(trigger, reason, event, isNext),
			isNext ? 0 : this.#options.getDelay()
		);
	}

	#scheduleClose(event: Event) {
		this.#schedule(() => this.close('hover-out', event), this.#options.getCloseDelay());
	}

	#clearIntent() {
		clearTimeout(this.#timer);
		if (this.#gap) document.removeEventListener('pointermove', this.#moveInGap);
		this.#drag?.abort();
		this.#gap = this.#crossed = this.#drag = null;
	}

	// --- Pointer ------------------------------------------------------------------------------

	enterTrigger(trigger: HTMLElement, event: PointerEvent) {
		// A touch has no hover, and its press must follow the link.
		if (event.pointerType === 'touch' || this.#isPressed) return;
		const isShown = this.isOpen && this.trigger === trigger;
		if (this.#gap && !isShown) {
			this.#crossed = trigger;
			this.#moveInGap(event);
			return;
		}
		this.#clearIntent();
		if (!isShown) this.#scheduleOpen(trigger, 'hover', event);
	}

	leaveTrigger(trigger: HTMLElement, event: PointerEvent) {
		if (event.pointerType === 'touch') return;
		this.#isPressed = false;
		if (this.#crossed) {
			if (this.#crossed === trigger) this.#crossed = null;
			return;
		}
		this.#clearIntent();
		if (!this.isOpen || this.#hasFocus) return;
		if (!this.content || this.trigger !== trigger) return this.#scheduleClose(event);
		const side = this.content.dataset.placement as Side;
		const exit = { x: event.clientX, y: event.clientY };
		const polygon = buildSafePolygon(exit, this.content.getBoundingClientRect(), side);
		this.#gap = { polygon, event };
		document.addEventListener('pointermove', this.#moveInGap);
		this.#waitInGap();
	}

	pressTrigger(event: Event) {
		// The pointer is still on the trigger: the card must not open again under the press.
		this.#isPressed = event.type === 'pointerdown';
		this.close('trigger-press', event);
	}

	enterContent(event: PointerEvent) {
		// A card in its exit animation is not a card that the user reads.
		if (event.pointerType === 'touch' || !this.isOpen) return;
		this.#isPointerOnContent = true;
		this.#clearIntent();
		// A card in this card is not inside its element, and the pointer is still in both.
		this.parent?.enterContent(event);
	}

	leaveContent(event: PointerEvent) {
		if (event.pointerType === 'touch') return;
		this.#isPointerOnContent = false;
		if (this.isOpen && !this.#hasFocus) {
			if (event.buttons) this.#closeOnRelease();
			else this.#scheduleClose(event);
		}
		this.parent?.leaveContent(event);
	}

	// A drag that selects the text of the card can go out of it.
	#closeOnRelease() {
		this.#clearIntent();
		const drag = (this.#drag = new AbortController());
		const release = (event: Event) => {
			this.#clearIntent();
			this.#scheduleClose(event);
		};
		document.addEventListener('pointerup', release, { signal: drag.signal });
		document.addEventListener('pointercancel', release, { signal: drag.signal });
	}

	#waitInGap() {
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => this.#leaveGap(), GAP_STALL_MS);
	}

	/** Goes on as if there was no safe area: opens for the trigger under the pointer, or closes. */
	#leaveGap() {
		const { event } = this.#gap!;
		const crossed = this.#crossed;
		this.#clearIntent();
		if (crossed) this.open(crossed, 'hover', event);
		else this.#scheduleClose(event);
	}

	#moveInGap = (event: PointerEvent) => {
		if (!this.#gap) return;
		const point = { x: event.clientX, y: event.clientY };
		if (isPointInPolygon(point, this.#gap.polygon)) this.#waitInGap();
		else this.#leaveGap();
	};

	// --- Focus --------------------------------------------------------------------------------

	focusTrigger(trigger: HTMLElement, event: FocusEvent) {
		this.#pendingBlur?.();
		// A focus that comes after a press opens nothing, and also the one that a layer gives back when
		// it closes. A focus from a script of the page looks the same as the one from a screen reader,
		// thus the two open the card.
		if (isFocusFromLibrary(trigger) || !shouldShowFocusVisible(trigger)) return;
		this.#hasFocus = true;
		if (!this.isOpen || this.trigger !== trigger) this.#scheduleOpen(trigger, 'focus', event);
	}

	/** The focus left the trigger or the content. */
	blur(event: FocusEvent) {
		const next = event.relatedTarget;
		if (next instanceof Node && (this.content?.contains(next) || this.trigger?.contains(next))) {
			return;
		}
		// A press on the text of the card takes the focus away from its links. The card stays, and
		// from then on the pointer holds it: no later blur can tell that the user went away.
		if (!next && this.#isPointerOnContent) {
			this.#hasFocus = false;
			return;
		}
		if (!this.isOpen) this.#clearIntent();
		else if (this.#hasFocus) this.#closeSoon(event);
		this.#hasFocus = false;
	}

	// Chromium also sends `blur` for an element that leaves the page, in the middle of the update.
	// The close waits, thus a trigger or a card that goes can drop it. A focus that comes first, in
	// the same task, runs it at once.
	#closeSoon(event: FocusEvent) {
		this.#pendingBlur = () => {
			this.#pendingBlur = null;
			if (!this.#isDestroyed) this.close('focus-out', event);
		};
		queueMicrotask(() => this.#pendingBlur?.());
	}

	focusContent() {
		this.#pendingBlur?.();
		this.#clearIntent();
		this.#hasFocus = true;
	}

	/**
	 * What an open card needs from the page. The card is at the end of the page, and `Tab` must read
	 * as if it was right after its trigger.
	 */
	listen() {
		// Two cards that fade at the same time show two texts, one over the other.
		if (this.isInstant && lastCard && !this.#isInside(lastCard)) lastCard.isInstant = true;
		if (openCard && openCard !== this && !this.#isInside(openCard)) openCard.close('other-card');
		// eslint-disable-next-line @typescript-eslint/no-this-alias -- the one card that is open on the page
		openCard = lastCard = this;
		// Before the focus trap of a dialog around the links, which takes `Tab` on the last one.
		window.addEventListener('keydown', this.#handleKeydown, true);
		document.addEventListener('pointermove', this.#handleMove);
		return () => {
			window.removeEventListener('keydown', this.#handleKeydown, true);
			document.removeEventListener('pointermove', this.#handleMove);
			if (openCard === this) openCard = this.parent?.isOpen ? this.parent : null;
			lastCloseAt = Date.now();
			this.#isPointerOnContent = false;
		};
	}

	#isInside(card: PreviewCardContext) {
		for (let parent = this.parent; parent; parent = parent.parent) {
			if (parent === card) return true;
		}
		return false;
	}

	/**
	 * A drag that takes the selected text away ends with no `pointerup`, and the enter and leave
	 * events of Firefox can end on an enter. A move with no button shows where the pointer is.
	 */
	#handleMove = (event: PointerEvent) => {
		if (event.buttons || !(this.#isPointerOnContent || this.#drag)) return;
		// A part that draws itself again can take the target out of the page before this runs: only
		// the path still says where the pointer is. Firefox can send such a move to the document,
		// which says nothing. The next move will.
		if (!(event.target instanceof Element)) return;
		const path = event.composedPath();
		const isCard = (node: EventTarget) =>
			node instanceof Element && node.hasAttribute('data-preview-card-content');
		if (path.some(isCard)) return;
		this.#clearIntent();
		this.#isPointerOnContent = false;
		if (!this.#hasFocus && !path.includes(this.trigger!)) this.#scheduleClose(event);
	};

	#handleKeydown = (event: KeyboardEvent) => {
		if (event.defaultPrevented) return;
		if (isDismissKey(event)) {
			// One `Escape` closes one thing: a dialog under the card stays.
			if (openCard !== this) return;
			event.preventDefault();
			this.close('escape-key', event);
			return;
		}
		if (event.key !== 'Tab' || !this.content || !this.trigger) return;
		const stops = getFocusableElements(this.content);
		const target = document.activeElement;
		let next: HTMLElement | undefined;
		if (event.shiftKey) {
			if (target === stops[0]) next = this.trigger;
		} else if (target === this.trigger) next = stops[0];
		else if (target && target === stops.at(-1)) {
			const { content } = this;
			const page = getFocusableElements(document.body);
			next = page.slice(page.indexOf(this.trigger) + 1).find((stop) => !content.contains(stop));
		}
		if (!next) return;
		event.preventDefault();
		next.focus();
	};

	destroy() {
		this.#isDestroyed = true;
		this.#clearIntent();
		if (lastCard === this) lastCard = null;
	}
}

const PREVIEW_CARD_KEY = Symbol('preview-card');

export function getPreviewCardContext(): PreviewCardContext | undefined {
	return getContext(PREVIEW_CARD_KEY);
}

export function setPreviewCardContext(context: PreviewCardContext): PreviewCardContext {
	return setContext(PREVIEW_CARD_KEY, context);
}

export function usePreviewCardContext(part: string): PreviewCardContext {
	const context = getPreviewCardContext();
	if (!context) throw new Error(`${part} must be used inside a PreviewCard.Root`);
	return context;
}
