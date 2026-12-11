<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import {
		setSortableItemContext,
		useSortableListContext,
		useSortableRootContext,
		type SortableItemContext,
		type SortableItemRegistration
	} from '../root/context.js';
	import type { SortableItemProps, SortableItemRenderState } from '../types.js';
	import SortableItemContent from './sortable-item-content.svelte';

	/**
	 * Sortable.Item — one item of a list.
	 *
	 * Without a `Sortable.Handle` the whole item starts a drag, and the item is the tab stop. With
	 * a handle only the handle does, and the handle takes the focus. The item stays at its place
	 * during a drag: it shows `data-dragging`, and `--sortable-drag-x` and `--sortable-drag-y` give
	 * the distance of the pointer, or in a keyboard drag the distance to the target. The other
	 * items get the distance to their place with the target in `--sortable-shift`.
	 */
	const domId = $props.id();

	let {
		id,
		type,
		disabled = false,
		label,
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		style,
		onpointerdown,
		onkeydown,
		onclick,
		onfocus,
		onblur,
		...restProps
	}: SortableItemProps = $props();

	const root = useSortableRootContext('Sortable.Item');
	const list = useSortableListContext('Sortable.Item');

	let itemRef: HTMLDivElement | null = $state(null);
	let handleRef: (() => HTMLElement | null) | null = $state(null);
	let focused = $state(false);
	let focusVisible = $state(false);

	$effect(() => {
		element = itemRef;
	});

	const isDisabled = $derived(disabled || list.isDisabled || root.isDisabled);
	// Functions, not deriveds: a derived keeps its first value on the server, and the second
	// render of the item there must see the handle.
	const hasHandle = () => handleRef !== null;

	function itemLabel(): string {
		if (label) return label;
		return itemRef?.textContent?.replace(/\s+/g, ' ').trim() ?? String(id);
	}

	const registration: SortableItemRegistration = {
		get id() {
			return id;
		},
		element: () => itemRef,
		source: () => handleRef?.() ?? itemRef,
		get disabled() {
			return isDisabled;
		},
		get type() {
			return type;
		},
		label: itemLabel
	};

	registerAtSetup(
		() => list.registerItem(registration),
		() => id
	);

	const drag = $derived(root.drag);
	const dragging = $derived(drag !== null && drag.itemId === id);
	const placeholder = $derived(dragging && root.isPointerDrag && root.hasOverlay);
	const dropPosition = $derived(drag?.edge?.itemId === id ? drag.edge.side : undefined);
	const shift = $derived(drag && !dragging ? root.getShift(id) : 0);
	const isTabStop = $derived(list.activeItemId === id);

	// The item takes the focus back after a move, also when the move makes it again in a new list.
	$effect(() => {
		if (root.pendingFocusId !== id || !itemRef) return;
		queueMicrotask(root.restoreFocus);
	});

	let stopFocusVisible: (() => void) | null = null;
	let renderAgain: (() => void) | null = null;
	let renders: number | undefined = $state();

	const elementId = `sortable-item-${domId}`;

	const itemContext: SortableItemContext = {
		get id() {
			return id;
		},
		elementId,
		get label() {
			return label ?? '';
		},
		get isDisabled() {
			return isDisabled;
		},
		get isDragging() {
			return dragging;
		},
		get isTabStop() {
			return isTabStop;
		},
		registerHandle(getElement) {
			const first = handleRef === null;
			handleRef = getElement;
			// On the server the attributes of the item are out already: render it again.
			if (first) renderAgain?.();
			return () => {
				if (handleRef === getElement) handleRef = null;
			};
		},
		setSourceFocus(nextFocused, nextVisible) {
			focused = nextFocused;
			focusVisible = nextFocused && nextVisible;
		}
	};

	setSortableItemContext(itemContext);

	const renderState: SortableItemRenderState = $derived({
		dragging,
		placeholder,
		focused,
		focusVisible,
		disabled: isDisabled
	});

	function isOwnEvent(event: Event): boolean {
		return !hasHandle() && event.target === itemRef;
	}

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerdown?.(event);
		if (event.defaultPrevented || hasHandle()) return;
		root.pressSource(event, list.id, id, { handle: false });
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeydown?.(event);
		if (!isOwnEvent(event)) return;
		root.keySource(event, list.id, id);
	}

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onclick?.(event);
		if (event.defaultPrevented || !isOwnEvent(event)) return;
		root.clickSource(event, list.id, id);
	}

	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onfocus?.(event);
		if (!isOwnEvent(event) || !itemRef) return;
		trackInteractionModality(event, itemRef);
		list.setActiveItem(id);
		itemContext.setSourceFocus(true, shouldShowFocusVisible(itemRef));
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(itemRef, (visible) => {
			focusVisible = focused && visible;
		});
	}

	function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onblur?.(event);
		if (!isOwnEvent(event)) return;
		stopFocusVisible?.();
		stopFocusVisible = null;
		itemContext.setSourceFocus(false, false);
		root.blurSource(event, id);
	}

	$effect(() => () => untrack(() => stopFocusVisible?.()));

	// Without a handle the item is the element that starts a drag. It keeps its own scroll: a
	// finger that waits for `touchDelay` starts the drag, and a swipe scrolls. The callout of a
	// long press on a link or an image in the item must not open.
	const inlineStyle = () =>
		`${!hasHandle() && !isDisabled ? '-webkit-touch-callout: none;' : ''}${style ? ` ${style}` : ''}` ||
		undefined;
	const isSource = () => !hasHandle();
</script>

<!-- The item is the element that starts a drag when it has no handle: it takes the focus and the
keys then. A list item has no interactive role, and a button inside a list breaks the list. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	{...restProps}
	bind:this={itemRef}
	id={elementId}
	role="listitem"
	tabindex={isSource() ? (isTabStop ? 0 : -1) : undefined}
	aria-roledescription={isSource() && !isDisabled ? root.itemRoleDescription : undefined}
	aria-describedby={isSource() && !isDisabled ? root.instructionsId : undefined}
	class={className}
	style={inlineStyle()}
	data-sortable-item="true"
	data-dragging={dragging || undefined}
	data-placeholder={placeholder || undefined}
	data-drop-position={dropPosition}
	data-shifted={shift !== 0 || undefined}
	style:--sortable-shift={shift ? `${shift}px` : undefined}
	data-disabled={isDisabled || undefined}
	data-focused={focused || undefined}
	data-focus-visible={focusVisible || undefined}
	onpointerdown={handlePointerDown}
	onkeydown={handleKeyDown}
	onclick={handleClick}
	onfocus={handleFocus}
	onblur={handleBlur}
>
	<SortableItemContent bind:renders connect={(next) => (renderAgain = next)}>
		{#if children}
			{@render (children as Snippet<[SortableItemRenderState]>)(renderState)}
		{/if}
	</SortableItemContent>
</div>
