import { onDestroy, untrack } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import { storeReader } from '../../internal/store-reader.js';
import { followKeyPress, followPress, isPressKey } from '../../primitives/press.js';
import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
import { useMenuContext } from '../root/context.js';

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
	/** The handlers of the consumer. Each one runs after ours, as in Menu.SubmenuTrigger. */
	getHandlers: () => Pick<
		HTMLAttributes<HTMLDivElement>,
		'onclick' | 'onpointerdown' | 'onkeydown' | 'onpointerenter' | 'onpointerleave'
	>;
};

type ItemEvent<E extends Event> = E & { currentTarget: EventTarget & HTMLDivElement };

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
	// The pointer went down on this item and is still down. Not state: only the handlers read it.
	let holdsPointer = false;
	const isPressedComputed = $derived(isPressed && !options.getDisabled());
	const rowKey = {};

	function endPress() {
		isPressed = holdsPointer = false;
	}

	// A disabled item can never be pressed; drop any lingering press state.
	$effect(() => {
		if (options.getDisabled()) endPress();
	});

	// Register (and keep updated) this item with the menu context.
	$effect(() => {
		const id = itemId;
		const element = options.getElement();
		const data = {
			textValue: options.getTextValue(),
			element: element ?? undefined,
			disabled: options.getDisabled(),
			onSelect: options.getOnAction(),
			closeOnSelect: options.getCloseOnSelect()
		};
		ctx.registerItem(id, data);
		ctx.keyboardNav.updateItems();
		return () => {
			untrack(() => ctx.unregisterItem(id, data));
		};
	});

	onDestroy(() => leaveHoverRow(rowKey));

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
		handleClick(event: ItemEvent<MouseEvent>) {
			if (options.getDisabled()) return;
			ctx.selectItem(itemId, event);
			options.getHandlers().onclick?.(event);
		},
		handlePointerDown(event: ItemEvent<PointerEvent>) {
			if (!options.getDisabled() && event.button === 0) {
				isPressed = holdsPointer = true;
				followPress(event, endPress);
			}
			options.getHandlers().onpointerdown?.(event);
		},
		/** The menu acts on the key: this is only how the item looks while the key is down. */
		handleKeyDown(event: ItemEvent<KeyboardEvent>) {
			const isOwn = event.target === event.currentTarget && !event.repeat;
			if (!options.getDisabled() && isOwn && isPressKey(event)) {
				isPressed = true;
				followKeyPress(event, endPress);
			}
			options.getHandlers().onkeydown?.(event);
		},
		handlePointerEnter(event: ItemEvent<PointerEvent>) {
			if (!options.getDisabled()) {
				const row = { key: rowKey, start: highlight, stop: () => {} };
				if (enterHoverRow(event, row)) highlight(event);

				// Re-entering the item that started the press (button still held) restores its
				// pressed look; arriving on an item that didn't start the press leaves it alone.
				isPressed = holdsPointer && (event.buttons & 1) === 1;
			}
			options.getHandlers().onpointerenter?.(event);
		},
		handlePointerLeave(event: ItemEvent<PointerEvent>) {
			leaveHoverRow(rowKey);
			isPressed = false;
			// A mouse keeps the highlight where it rested, as a menu does. A finger has no hover,
			// and its press gave the highlight: when the finger leaves, the item is not the target.
			if (event.pointerType === 'touch') ctx.clearHighlightFromPointer(itemId);
			options.getHandlers().onpointerleave?.(event);
		}
	};
}
