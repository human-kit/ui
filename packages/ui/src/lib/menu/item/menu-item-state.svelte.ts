import { onMount, onDestroy, untrack } from 'svelte';
import type { MouseEventHandler } from 'svelte/elements';
import { storeReader } from '../../internal/store-reader.js';
import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
import { useMenuContext } from '../root/context.js';

type PointerPressOwner = {
	key: symbol;
	pointerId: number | null;
	/** Clears the owning item's pressed state (bound to that item's instance). */
	release: () => void;
};

// Tracks which item currently "owns" a pointer press so that dragging the held pointer
// onto a sibling doesn't light it up as pressed — the press belongs to the item it began on.
let pointerPressOwner: PointerPressOwner | null = null;

// The press can end anywhere on the page, so pointerup/pointercancel are observed on
// `window` — but as a single module-level pair shared by ALL items (refcounted by mounted
// instances), instead of two listeners per item.
let pointerEndListenerRefCount = 0;

function handleGlobalPointerEnd(event: PointerEvent) {
	const owner = pointerPressOwner;
	if (!owner) return;
	if (owner.pointerId !== null && owner.pointerId !== event.pointerId) return;
	owner.release();
}

function acquireGlobalPointerEndListeners() {
	if (typeof window === 'undefined') return;
	if (pointerEndListenerRefCount === 0) {
		window.addEventListener('pointerup', handleGlobalPointerEnd);
		window.addEventListener('pointercancel', handleGlobalPointerEnd);
	}
	pointerEndListenerRefCount += 1;
}

function releaseGlobalPointerEndListeners() {
	if (typeof window === 'undefined') return;
	pointerEndListenerRefCount = Math.max(0, pointerEndListenerRefCount - 1);
	if (pointerEndListenerRefCount === 0) {
		window.removeEventListener('pointerup', handleGlobalPointerEnd);
		window.removeEventListener('pointercancel', handleGlobalPointerEnd);
	}
}

export type MenuItemStateOptions = {
	/** The public name of the part, for the error outside a Menu.Root. */
	part: string;
	/** The id that `$props.id()` made for the part. */
	generatedId: string;
	getValue: () => string | number | undefined;
	getTextValue: () => string | undefined;
	getDisabled: () => boolean;
	getCloseOnSelect: () => boolean | undefined;
	getOnAction: () => ((event?: Event) => void) | undefined;
	getElement: () => HTMLElement | null;
	getOnClick: () => MouseEventHandler<HTMLDivElement> | null | undefined;
};

/**
 * The behaviour that Menu.Item, Menu.CheckboxItem and Menu.RadioItem share: registration with
 * the menu, the highlight, the pointer press, and activation. Each part keeps its own markup, so
 * its role and its state attributes are fixed in the part and not overridden by attributes.
 * Uses runes and lifecycle functions, so it must be called during component init.
 */
export function createMenuItemState(options: MenuItemStateOptions) {
	const ctx = useMenuContext(options.part);

	const itemId = $derived(options.getValue() ?? options.generatedId);
	const idType = $derived(typeof itemId === 'number' ? 'number' : undefined);

	const readFocusedId = storeReader(ctx.keyboardNav.state.focusedId);
	const isHighlighted = $derived.by(() => {
		const focusedId = readFocusedId();
		return focusedId !== null && focusedId !== undefined && String(focusedId) === String(itemId);
	});

	let isPressed = $state(false);
	const pointerPressOwnerKey = Symbol('menu-item-press');
	const isPressedComputed = $derived(isPressed && !options.getDisabled());

	// A disabled item can never be pressed; drop any lingering press state.
	$effect(() => {
		if (options.getDisabled()) clearPressedState();
	});

	// Register (and keep updated) this item with the menu context.
	$effect(() => {
		const id = itemId;
		const element = options.getElement();
		ctx.registerItem(id, {
			textValue: options.getTextValue(),
			element: element ?? undefined,
			disabled: options.getDisabled(),
			onSelect: options.getOnAction(),
			closeOnSelect: options.getCloseOnSelect()
		});
		ctx.keyboardNav.updateItems();
		return () => {
			untrack(() => ctx.unregisterItem(id));
		};
	});

	onMount(() => {
		acquireGlobalPointerEndListeners();
	});

	onDestroy(() => {
		releaseGlobalPointerEndListeners();
		clearOwnedPointerPress();
		leaveHoverRow(pointerPressOwnerKey);
	});

	function getEventPointerId(event: PointerEvent | MouseEvent) {
		return 'pointerId' in event ? event.pointerId : null;
	}

	function ownsPointerPress(event: PointerEvent | MouseEvent) {
		if (pointerPressOwner?.key !== pointerPressOwnerKey) return false;
		const pointerId = getEventPointerId(event);
		return (
			pointerPressOwner.pointerId === null ||
			pointerId === null ||
			pointerPressOwner.pointerId === pointerId
		);
	}

	function clearOwnedPointerPress() {
		if (pointerPressOwner?.key === pointerPressOwnerKey) {
			pointerPressOwner = null;
		}
	}

	function clearPressedState() {
		isPressed = false;
		clearOwnedPointerPress();
	}

	// Hovering a sibling collapses an open submenu — but defer while the pointer is travelling
	// toward it (safe-triangle intent), so diagonal moves aren't interrupted.
	function highlight(event: PointerEvent) {
		if (options.getDisabled()) return;
		ctx.highlightItemFromPointer(itemId, event.clientX, event.clientY, event.pointerType);
	}

	return {
		get itemId() {
			return itemId;
		},
		get idType() {
			return idType;
		},
		get isHighlighted() {
			return isHighlighted;
		},
		get isPressed() {
			return isPressedComputed;
		},
		handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
			if (options.getDisabled()) return;
			ctx.selectItem(itemId, event);
			options.getOnClick()?.(event);
		},
		handlePointerDown(event: PointerEvent) {
			if (options.getDisabled() || event.button !== 0) return;
			pointerPressOwner = {
				key: pointerPressOwnerKey,
				pointerId: event.pointerId,
				release: clearPressedState
			};
			isPressed = true;
		},
		handlePointerUp(event: PointerEvent) {
			if (event.button !== 0) return;
			clearPressedState();
		},
		handlePointerEnter(event: PointerEvent) {
			if (options.getDisabled()) return;
			const row = { key: pointerPressOwnerKey, start: highlight, stop: () => {} };
			if (enterHoverRow(event, row)) highlight(event);

			// Re-entering the item that started the press (button still held) restores its
			// pressed look; arriving on an item that didn't start the press leaves it alone.
			if ((event.buttons & 1) === 1) {
				isPressed = ownsPointerPress(event);
			} else {
				clearOwnedPointerPress();
			}
		},
		handlePointerLeave(event: PointerEvent) {
			leaveHoverRow(pointerPressOwnerKey);
			isPressed = false;
			// A mouse keeps the highlight where it rested, as a menu does. A finger has no hover,
			// and its press gave the highlight: when the finger leaves, the item is not the target.
			if (event.pointerType === 'touch') ctx.clearHighlightFromPointer(itemId);
		}
	};
}
