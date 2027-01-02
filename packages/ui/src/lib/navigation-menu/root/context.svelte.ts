import { getContext, setContext, tick } from 'svelte';
import { isRtl } from '../../internal/rtl.js';
import { isTargetInTopLayerAbove } from '../../primitives/click-outside.js';
import { getFocusableElements } from '../../primitives/focus-trap.js';
import { focusWithModality, getInteractionModality } from '../../primitives/input-modality.js';
import { getLayerCount } from '../../primitives/layer-stack.js';
import { VersionedMap } from '../../primitives/versioned-collections.svelte.js';
import {
	buildSafePolygon,
	isPointInPolygon,
	type Point,
	type Side
} from '../../tooltip/root/safe-polygon.js';
import { isDismissKey } from '../../internal/composition.js';

export type NavigationMenuValue = string | number;

export type NavigationMenuOrientation = 'horizontal' | 'vertical';

/** Where the open panel moved, on the screen, or `null` when it opened from the closed state. */
export type NavigationMenuActivationDirection = 'left' | 'right' | 'up' | 'down' | null;

export type NavigationMenuChangeReason =
	| 'trigger-press'
	| 'hover'
	| 'hover-out'
	| 'link-press'
	| 'outside-press'
	| 'escape-key'
	| 'focus-out'
	| 'history';

export type NavigationMenuChangeDetails = {
	/** What caused the change. */
	reason: NavigationMenuChangeReason;
	/** The event that caused the change. */
	event?: Event;
	/** Stops the change: the open panel stays as it is. */
	cancel: () => void;
	/** Whether `cancel` ran. */
	readonly isCanceled: boolean;
};

type NavigationMenuOptions = {
	getValue: () => NavigationMenuValue | null;
	setValue: (value: NavigationMenuValue | null) => void;
	onChange: (value: NavigationMenuValue | null, details: NavigationMenuChangeDetails) => void;
	getOrientation: () => NavigationMenuOrientation;
	getDelay: () => number;
	getCloseDelay: () => number;
	getOpenOnHover: () => boolean;
	getElement: () => HTMLElement | null;
};

/** The shared panel, while a `NavigationMenu.Viewport` is in the page. */
export type NavigationMenuViewportState = {
	/** The element that the panels move into. */
	readonly host: HTMLElement;
	/** The box that the user sees. */
	readonly frame: HTMLElement;
	/** Whether the box is in view, its exit animation included. */
	readonly isMounted: boolean;
};

// How long a pointer in the safe area can stay still before the menu acts on where it is.
const GAP_STALL_MS = 120;

const LEVEL_SELECTOR = '[data-navigation-menu-list], [data-navigation-menu-content]';
const STOP_SELECTOR =
	'[data-navigation-menu-trigger]:not(:disabled), a[href][data-navigation-menu-link]';

/** One item of the menu, as its trigger and its panel share it. */
export class NavigationMenuItemState {
	readonly root: NavigationMenuContext;
	readonly panelId: string;
	readonly #getValue: () => NavigationMenuValue;
	trigger = $state.raw<HTMLElement | null>(null);
	panel = $state.raw<HTMLElement | null>(null);

	constructor(root: NavigationMenuContext, id: string, getValue: () => NavigationMenuValue) {
		this.root = root;
		this.panelId = `${id}-panel`;
		this.#getValue = getValue;
	}

	get value() {
		return this.#getValue();
	}
	get isOpen() {
		return this.root.value === this.value;
	}
}

/**
 * The state of a navigation menu: which panel is open and why, the hover intent with its safe
 * area, and the keys. The panels stay in the page when they are closed, thus the state holds no
 * content.
 */
export class NavigationMenuContext {
	readonly parent: NavigationMenuContext | null;
	readonly #options: NavigationMenuOptions;
	readonly #items = new VersionedMap<NavigationMenuValue, NavigationMenuItemState>();
	viewport = $state.raw<NavigationMenuViewportState | null>(null);
	#move = $state.raw<{ to: NavigationMenuValue; direction: NavigationMenuActivationDirection }>();
	#lastItem: NavigationMenuItemState | undefined;

	/** Whether a press or a key opened the panel: the pointer does not close it when it leaves. */
	#isPinned = true;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#gap: { polygon: Point[]; event: Event } | null = null;
	/** The trigger that the pointer crosses on its way to the open panel. */
	#crossed: NavigationMenuItemState | null = null;
	#layersBelow = 0;
	#isDestroyed = false;

	constructor(options: NavigationMenuOptions, parent: NavigationMenuContext | null) {
		this.#options = options;
		this.parent = parent;
	}

	get value() {
		return this.#options.getValue();
	}
	get orientation() {
		return this.#options.getOrientation();
	}

	/** The open item, or the last one that was open: it stays in view through the exit animation. */
	readonly shownItem = $derived.by(() => {
		const value = this.value;
		if (value !== null) this.#lastItem = this.#items.get(value);
		return this.#lastItem;
	});

	/** The direction of the last move, while the panel that it opened is still the open one. */
	get activationDirection(): NavigationMenuActivationDirection {
		return this.#move && this.#move.to === this.value ? this.#move.direction : null;
	}

	/** Call it when the first panel opens: what opens later is above the menu. */
	countLayers() {
		this.#layersBelow = getLayerCount();
	}

	/** Whether an overlay is open above the panel, such as a menu or a dialog that opened from it. */
	get isCovered() {
		return getLayerCount() > this.#layersBelow;
	}

	register(item: NavigationMenuItemState) {
		const { value } = item;
		this.#items.set(value, item);
		return () => {
			if (this.#items.get(value) !== item) return;
			this.#items.delete(value);
			// The menu closes when its open item leaves the page. Later than the update, because a new
			// part can take its place.
			if (this.value !== value) return;
			queueMicrotask(() => {
				if (this.#isDestroyed || this.value !== value || this.#items.has(value)) return;
				this.set(null, 'hover-out');
			});
		};
	}

	/** Asks for a change of the open panel. Returns whether it happened. */
	set(next: NavigationMenuValue | null, reason: NavigationMenuChangeReason, event?: Event) {
		this.#clearIntent();
		const before = this.value;
		if (next === before) return false;
		let isCanceled = false;
		this.#options.onChange(next, {
			reason,
			event,
			cancel: () => {
				isCanceled = true;
			},
			get isCanceled() {
				return isCanceled;
			}
		});
		if (isCanceled) return false;

		const closing = before === null ? undefined : this.#items.get(before);
		this.#isPinned = reason !== 'hover';
		if (next !== null) this.#move = { to: next, direction: this.#directionOf(closing, next) };
		this.#options.setValue(next);

		// The focus cannot stay in a panel that goes away.
		if (reason !== 'focus-out' && closing?.panel?.contains(document.activeElement)) {
			if (closing.trigger) focusWithModality(closing.trigger, getInteractionModality());
		}
		return true;
	}

	/** Closes this menu and the menus around it, after the user followed a link. */
	closeAll(event: Event) {
		this.set(null, 'link-press', event);
		this.parent?.closeAll(event);
	}

	#directionOf(
		from: NavigationMenuItemState | undefined,
		next: NavigationMenuValue
	): NavigationMenuActivationDirection {
		const a = from?.trigger?.getBoundingClientRect();
		const b = this.#items.get(next)?.trigger?.getBoundingClientRect();
		if (!a || !b) return null;
		if (this.orientation === 'vertical') return b.top > a.top ? 'down' : 'up';
		return b.left > a.left ? 'right' : 'left';
	}

	// --- Pointer ------------------------------------------------------------------------------

	/** The first press on a panel that the pointer opened keeps it open. The next one closes it. */
	press(item: NavigationMenuItemState, event: Event) {
		if (item.isOpen && !this.#isPinned) {
			this.#clearIntent();
			this.#isPinned = true;
		} else this.set(item.isOpen ? null : item.value, 'trigger-press', event);
	}

	enterTrigger(item: NavigationMenuItemState, event: PointerEvent) {
		// A touch has no hover: its press opens the panel.
		if (event.pointerType === 'touch' || !this.#options.getOpenOnHover()) return;
		if (this.#gap && !item.isOpen) {
			// On its way to the open panel, the pointer can go over a different trigger.
			this.#crossed = item;
			this.#moveInGap(event);
			return;
		}
		this.#clearIntent();
		if (item.isOpen) return;
		const open = () => this.set(item.value, 'hover', event);
		const wait = this.value === null || this.#isPinned ? this.#options.getDelay() : 0;
		if (wait > 0) this.#timer = setTimeout(open, wait);
		else open();
	}

	leaveTrigger(item: NavigationMenuItemState, event: PointerEvent) {
		if (event.pointerType === 'touch') return;
		if (this.#crossed) {
			if (this.#crossed === item) this.#crossed = null;
			return;
		}
		this.#clearIntent();
		if (!item.isOpen || this.#isPinned) return;
		const frame = (this.viewport?.frame ?? item.panel)?.getBoundingClientRect();
		if (!frame || !item.trigger) return this.#scheduleClose(event);
		const side = sideOf(item.trigger.getBoundingClientRect(), frame);
		const exit = { x: event.clientX, y: event.clientY };
		this.#gap = { polygon: buildSafePolygon(exit, frame, side), event };
		document.addEventListener('pointermove', this.#moveInGap);
		this.#waitInGap();
	}

	enterPanel(event: PointerEvent) {
		if (event.pointerType !== 'touch') this.#clearIntent();
	}

	leavePanel(event: PointerEvent) {
		if (event.pointerType === 'touch' || this.#isPinned || this.value === null) return;
		// The user works with an overlay of the panel, which can be far from it.
		if (this.isCovered) this.#isPinned = true;
		else this.#scheduleClose(event);
	}

	#scheduleClose(event: Event) {
		clearTimeout(this.#timer);
		const close = () => this.set(null, 'hover-out', event);
		this.#timer = setTimeout(close, this.#options.getCloseDelay());
	}

	/** Goes on as if there was no safe area: opens the trigger under the pointer, or closes. */
	#leaveGap() {
		const { event } = this.#gap!;
		const crossed = this.#crossed;
		this.#clearIntent();
		if (crossed) this.set(crossed.value, 'hover', event);
		else this.#scheduleClose(event);
	}

	#waitInGap() {
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => this.#leaveGap(), GAP_STALL_MS);
	}

	#moveInGap = (event: PointerEvent) => {
		if (!this.#gap) return;
		const point = { x: event.clientX, y: event.clientY };
		if (isPointInPolygon(point, this.#gap.polygon)) this.#waitInGap();
		else this.#leaveGap();
	};

	#clearIntent() {
		clearTimeout(this.#timer);
		if (this.#gap) document.removeEventListener('pointermove', this.#moveInGap);
		this.#gap = this.#crossed = null;
	}

	// --- Focus and keys -----------------------------------------------------------------------

	/** Closes the panel when the focus goes to a place that is not its trigger or itself. */
	handleFocusIn(target: Node, event: Event) {
		const item = this.shownItem;
		if (this.value === null || !item) return;
		if (item.trigger?.contains(target) || item.panel?.contains(target)) return;
		// A press on a different trigger moves the focus first, and then opens its panel. A press on
		// what cannot take the focus gives it to a parent of the menu, such as a dialog: the text of a
		// panel, and in Safari a link too. To close here would take the link away before its click.
		const root = this.#options.getElement();
		const isPressInside = root?.contains(target) || target.contains(root);
		if (isPressInside && getInteractionModality() !== 'keyboard') return;
		// An overlay that opens from the panel takes the focus, and gives it back.
		if (root && isTargetInTopLayerAbove(root, target)) return;
		this.set(null, 'focus-out', event);
	}

	handleEscape(event: KeyboardEvent) {
		if (!isDismissKey(event) || event.defaultPrevented || this.value === null) return;
		// One `Escape` closes one thing: the overlay above the panel, the innermost menu, or the
		// overlay around the menu.
		if (this.isCovered) return;
		if (this.set(null, 'escape-key', event)) event.preventDefault();
	}

	handleKeydown(event: KeyboardEvent) {
		this.handleEscape(event);
		if (event.defaultPrevented || event.ctrlKey || event.metaKey) return;
		const target = event.target as HTMLElement;
		// Also with `Option`: these are the keys that go to the links in Safari.
		if (event.key === 'Tab') return this.#tab(event, target);
		// Any other element, such as a field in a panel, keeps its keys.
		if (event.altKey || event.shiftKey || !target.matches('a, button')) return;

		const root = this.#options.getElement();
		if (target.closest('[data-navigation-menu-root]') !== root) return;
		const level = target.closest<HTMLElement>(LEVEL_SELECTOR);
		if (!level) return;
		const inPanel = level.hasAttribute('data-navigation-menu-content');
		const vertical = this.orientation === 'vertical';
		const [forward, back] = isRtl(root) ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
		const { key } = event;

		const item = [...this.#items.values()].find((entry) => entry.trigger === target);
		if (item && key === (vertical ? forward : 'ArrowDown')) {
			event.preventDefault();
			if (!item.isOpen && !this.set(item.value, 'trigger-press', event)) return;
			// The panel is in view only after the change reached the page.
			void tick().then(() => item.panel && getFocusableElements(item.panel)[0]?.focus());
			return;
		}

		const stops = inPanel
			? getFocusableElements(level).filter((element) => element.matches('a, button'))
			: Array.from(level.querySelectorAll<HTMLElement>(STOP_SELECTOR)).filter(
					(element) => element.closest(LEVEL_SELECTOR) === level
				);
		const at = stops.indexOf(target);
		// A panel has the keys of the two axes. The list has the keys of its own axis only.
		const isNext =
			((inPanel || !vertical) && key === forward) || ((inPanel || vertical) && key === 'ArrowDown');
		const isPrevious =
			((inPanel || !vertical) && key === back) || ((inPanel || vertical) && key === 'ArrowUp');
		let next: HTMLElement | null | undefined;
		if (key === 'Home') next = stops[0];
		else if (key === 'End') next = stops.at(-1);
		else if (isNext) next = stops[at + 1];
		// Before the first link of a panel comes its trigger.
		else if (isPrevious) next = stops[at - 1] ?? (inPanel ? this.shownItem?.trigger : null);
		else return;
		event.preventDefault();
		next?.focus();
	}

	/**
	 * A shared viewport is after the list in the page, and `Tab` must read as if each panel was
	 * right after its trigger.
	 */
	#tab(event: KeyboardEvent, target: HTMLElement) {
		const item = this.shownItem;
		if (!this.viewport || this.value === null || !item?.trigger || !item.panel) return;
		const stops = getFocusableElements(item.panel);
		let next: HTMLElement | undefined;
		if (event.shiftKey) {
			if (target === stops[0]) next = item.trigger;
		} else if (target === item.trigger) next = stops[0];
		else if (target === stops.at(-1)) {
			const page = getFocusableElements(document.body);
			const { frame } = this.viewport;
			next = page.slice(page.indexOf(item.trigger) + 1).find((stop) => !frame.contains(stop));
		}
		if (!next) return;
		event.preventDefault();
		next.focus();
	}

	destroy() {
		this.#isDestroyed = true;
		this.#clearIntent();
	}
}

/** The side of the trigger that the panel is on. */
function sideOf(trigger: DOMRect, panel: DOMRect): Side {
	if (panel.top >= trigger.bottom - 1) return 'bottom';
	if (panel.bottom <= trigger.top + 1) return 'top';
	return panel.left >= trigger.left ? 'right' : 'left';
}

const ROOT_KEY = Symbol('navigation-menu');
const ITEM_KEY = Symbol('navigation-menu-item');

export function getNavigationMenuContext(): NavigationMenuContext | undefined {
	return getContext(ROOT_KEY);
}

export function setNavigationMenuContext(context: NavigationMenuContext): NavigationMenuContext {
	return setContext(ROOT_KEY, context);
}

export function useNavigationMenuContext(part: string): NavigationMenuContext {
	const context = getNavigationMenuContext();
	if (!context) throw new Error(`${part} must be used inside a NavigationMenu.Root`);
	return context;
}

export function setNavigationMenuItem(item: NavigationMenuItemState): NavigationMenuItemState {
	return setContext(ITEM_KEY, item);
}

export function useNavigationMenuItem(part: string): NavigationMenuItemState {
	const item = getContext<NavigationMenuItemState | undefined>(ITEM_KEY);
	if (!item) throw new Error(`${part} must be used inside a NavigationMenu.Item`);
	return item;
}
