<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { showPress, trackPress } from '../../primitives/press.js';
	import {
		ITEM_DRAGGING,
		ITEM_DROP_AFTER,
		ITEM_DROP_BEFORE,
		ITEM_PLACEHOLDER,
		setSortableItemContext,
		useSortableListContext,
		useSortableRootContext,
		type SortableItemContext,
		type SortableItemPart
	} from '../root/context.js';
	import type { SortableItemProps, SortableItemRenderState } from '../types.js';
	import SortableItemEnd from './sortable-item-end.svelte';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	/** What a press can be for, from the item to the smallest control in it. */
	const PRESSED_PARTS = '[tabindex],a[href],button,input,select,textarea,label,[contenteditable]';

	/**
	 * Sortable.Item — one item of a list.
	 *
	 * Without a `Sortable.Handle` the whole item starts a drag, and the item is the tab stop. With
	 * a handle only the handle does, and the handle takes the focus. The item stays at its place
	 * during a drag: it shows `data-dragging`, and `--sortable-drag-x` and `--sortable-drag-y` give
	 * the distance of the pointer, or in a keyboard drag the distance to the target. The other
	 * items get the distance to their place with the target in `--sortable-shift`, and on the two
	 * axes in `--sortable-shift-x` and `--sortable-shift-y`.
	 */
	const domId = $props.id();

	// No default values here: a default makes a closure per prop on every item.
	let {
		id,
		type,
		disabled,
		label,
		children,
		class: className,
		element = $bindable(),
		style,
		onpointerdown,
		onkeydown,
		onclick,
		...restProps
	}: SortableItemProps = $props();

	const root = useSortableRootContext('Sortable.Item');
	const list = useSortableListContext('Sortable.Item');

	// The bits after the bits of the drag, which the root writes.
	const DRAG_BITS = ITEM_DRAGGING | ITEM_PLACEHOLDER | ITEM_DROP_BEFORE | ITEM_DROP_AFTER;
	const TAB_STOP = 16;
	const FOCUSED = 32;
	const FOCUS_VISIBLE = 64;

	// The root and the list write these: the item reads no state that all the items share, thus
	// a change of the drag or of the tab stop reaches only the items that show it.
	let bits = $state(0);
	let shift = $state(0);
	let shiftX = $state(0);
	let shiftY = $state(0);

	let node: HTMLDivElement | null = null;
	let handleRef: (() => HTMLElement | null) | null = null;
	let stopFocusVisible: (() => void) | null = null;
	let renders: number | undefined = $state();

	const elementId = `sortable-item-${domId}`;

	function itemLabel(): string {
		if (label) return label;
		return node?.textContent?.replace(/\s+/g, ' ').trim() ?? String(id);
	}

	// One object is the registration of the item and the context of its handle.
	const item: SortableItemPart & SortableItemContext = {
		get id() {
			return id;
		},
		element: () => node,
		source: () => handleRef?.() ?? node,
		get disabled() {
			return disabled || list.isDisabled || root.isDisabled || false;
		},
		get type() {
			return type;
		},
		label: itemLabel,
		elementId,
		get text() {
			return label ?? '';
		},
		get isDragging() {
			return (bits & ITEM_DRAGGING) !== 0;
		},
		get isTabStop() {
			return (bits & TAB_STOP) !== 0;
		},
		registerHandle(getElement) {
			handleRef = getElement;
			isSource = false;
			return () => {
				if (handleRef !== getElement) return;
				handleRef = null;
				isSource = true;
			};
		},
		setSourceFocus(focused, focusVisible) {
			bits =
				(bits & ~(FOCUSED | FOCUS_VISIBLE)) |
				(focused ? FOCUSED : 0) |
				(focused && focusVisible ? FOCUS_VISIBLE : 0);
		},
		setDrag(next, move) {
			bits = (bits & ~DRAG_BITS) | next;
			shift = move.along;
			shiftX = move.x;
			shiftY = move.y;
		},
		setTabStop(tabStop) {
			bits = tabStop ? bits | TAB_STOP : bits & ~TAB_STOP;
		}
	};

	// Whether the item starts the drag itself: it has no handle. The handle registers after the
	// attributes of the item render, thus the item guesses from the last item. A right guess
	// writes these attributes one time. The server renders the item again instead.
	let isSource = $state(!browser || list.guessSource);

	/** After the content rendered: the item knows whether it has a handle. */
	function settle(): number | undefined {
		// On the server the attributes of the item are out already: render it again.
		if (!browser) return handleRef === null ? undefined : 1;
		// A wrong guess of a handle, and the guess of the next item.
		if ((list.guessSource = handleRef === null)) isSource = true;
		return undefined;
	}

	let unregister = list.registerItem(item);
	let registered = true;

	$effect(() => {
		const current = id;
		untrack(() => {
			// The setup registered the item. A new id registers it again.
			if (!registered) unregister = list.registerItem(item);
			registered = true;
			// The item takes the focus back after a move, also when the move makes it again in a
			// new list.
			if (root.pendingFocusId === current) queueMicrotask(root.restoreFocus);
		});
		return () => {
			registered = false;
			unregister();
			// The element is out of the document when the item goes, and not when its id changes.
			if (!node?.isConnected) stopFocusVisible?.();
		};
	});

	setSortableItemContext(item);

	const renderState: SortableItemRenderState = $derived({
		dragging: (bits & ITEM_DRAGGING) !== 0,
		placeholder: (bits & ITEM_PLACEHOLDER) !== 0,
		focused: (bits & FOCUSED) !== 0,
		focusVisible: (bits & FOCUS_VISIBLE) !== 0,
		disabled: item.disabled
	});

	function setNode(value: HTMLDivElement | null) {
		node = value;
		element = value;
	}

	function isOwnEvent(event: Event): boolean {
		return handleRef === null && event.target === node;
	}

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerdown?.(event);
		if (event.defaultPrevented || handleRef !== null) return;
		// The press of a control in the item, or of an item in it, is not a press of this item.
		const pressed = (event.target as Element).closest(PRESSED_PARTS);
		if (pressed === node && !item.disabled) showPress(event, trackPress);
		root.pressSource(event, list.id, id, { handle: false });
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeydown?.(event);
		if (!isOwnEvent(event)) return;
		if (!item.disabled) showPress(event, trackPress);
		root.keySource(event, list.id, id);
	}

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onclick?.(event);
		if (event.defaultPrevented || !isOwnEvent(event)) return;
		root.clickSource(event, list.id, id);
	}

	// `focusin` and `focusout` are delegated: no listener per item. An `onfocus` or `onblur`
	// of the consumer goes to the element with the other props.
	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (consumerPrevents(restProps.onfocusin, event)) return;
		if (!isOwnEvent(event) || !node) return;
		const target = node;
		trackInteractionModality(event, target);
		list.setActiveItem(id);
		item.setSourceFocus(true, shouldShowFocusVisible(target));
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(target, (visible) => {
			item.setSourceFocus((bits & FOCUSED) !== 0, visible);
		});
	}

	function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (consumerPrevents(restProps.onfocusout, event)) return;
		if (!isOwnEvent(event)) return;
		stopFocusVisible?.();
		stopFocusVisible = null;
		item.setSourceFocus(false, false);
		root.blurSource(event, id);
	}
</script>

<!-- The item is the element that starts a drag when it has no handle: it takes the focus and the
keys then. A list item has no interactive role, and a button inside a list breaks the list. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- Without a handle the item keeps its own scroll: a finger that waits for `touchDelay` starts
the drag, and a swipe scrolls. The callout of a long press on a link or an image in the item must
not open. The expressions call no function: a call in an attribute makes a derived per item. -->
<div
	{...restProps}
	bind:this={() => node, setNode}
	id={elementId}
	role="listitem"
	tabindex={isSource ? ((bits & TAB_STOP) !== 0 ? 0 : -1) : undefined}
	aria-roledescription={isSource && !item.disabled ? root.itemRoleDescription : undefined}
	aria-describedby={isSource && !item.disabled ? root.instructionsId : undefined}
	class={className === undefined ? '' : className}
	style={`${isSource && !item.disabled ? '-webkit-touch-callout: none;' : ''}${style ? ` ${style}` : ''}` ||
		undefined}
	data-sortable-item="true"
	data-dragging={(bits & ITEM_DRAGGING) !== 0 || undefined}
	data-placeholder={(bits & ITEM_PLACEHOLDER) !== 0 || undefined}
	data-drop-position={(bits & ITEM_DROP_BEFORE) !== 0
		? 'before'
		: (bits & ITEM_DROP_AFTER) !== 0
			? 'after'
			: undefined}
	data-shifted={shift !== 0 || shiftX !== 0 || shiftY !== 0 || undefined}
	style:--sortable-shift="{shift}px"
	style:--sortable-shift-x="{shiftX}px"
	style:--sortable-shift-y="{shiftY}px"
	data-disabled={item.disabled || undefined}
	data-focused={(bits & FOCUSED) !== 0 || undefined}
	data-focus-visible={(bits & FOCUS_VISIBLE) !== 0 || undefined}
	onpointerdown={handlePointerDown}
	onkeydown={handleKeyDown}
	onclick={handleClick}
	onfocusin={handleFocus}
	onfocusout={handleBlur}
>
	{@render (children as Snippet<[SortableItemRenderState]> | undefined)?.(renderState)}
	<SortableItemEnd bind:renders {settle} />
</div>
