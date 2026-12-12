<script lang="ts">
	import { untrack } from 'svelte';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import {
		useSortableItemContext,
		useSortableListContext,
		useSortableRootContext
	} from '../root/context.js';
	import type { SortableHandleProps } from '../types.js';

	/**
	 * Sortable.Handle — the part of an item that starts a drag.
	 *
	 * With a handle, only the handle starts a drag, and the rest of the item keeps its clicks, its
	 * text selection and its scroll. The handle is the tab stop of the item, and it is a button for
	 * a screen reader. It blocks the scroll of a finger, thus a drag from it starts at once.
	 */
	const domId = $props.id();

	let {
		'aria-label': ariaLabel,
		delayTouch = false,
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
	}: SortableHandleProps = $props();

	const root = useSortableRootContext('Sortable.Handle');
	const list = useSortableListContext('Sortable.Handle');
	const item = useSortableItemContext('Sortable.Handle');

	let handleRef: HTMLDivElement | null = $state(null);
	let focused = $state(false);
	let focusVisible = $state(false);
	let stopFocusVisible: (() => void) | null = null;

	$effect(() => {
		element = handleRef;
	});

	const unregister = item.registerHandle(() => handleRef);
	$effect(() => unregister);
	$effect(() => () => untrack(() => stopFocusVisible?.()));

	const handleId = `sortable-handle-${domId}`;
	// Without a name of its own, the handle reads "Move" and the text of its item.
	const labelledBy = $derived(
		ariaLabel || item.label ? undefined : `${handleId} ${item.elementId}`
	);

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerdown?.(event);
		if (event.defaultPrevented) return;
		root.pressSource(event, list.id, item.id, { handle: true, delayTouch });
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeydown?.(event);
		root.keySource(event, list.id, item.id);
	}

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		root.clickSource(event, list.id, item.id);
	}

	function setFocus(nextFocused: boolean, nextVisible: boolean) {
		focused = nextFocused;
		focusVisible = nextFocused && nextVisible;
		item.setSourceFocus(focused, focusVisible);
	}

	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onfocus?.(event);
		if (!handleRef) return;
		trackInteractionModality(event, handleRef);
		list.setActiveItem(item.id);
		setFocus(true, shouldShowFocusVisible(handleRef));
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(handleRef, (visible) => setFocus(focused, visible));
	}

	function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onblur?.(event);
		stopFocusVisible?.();
		stopFocusVisible = null;
		setFocus(false, false);
		root.blurSource(event, item.id);
	}

	// `none`: a press on the handle is always a drag, never a scroll. The handle is small, thus a
	// swipe on the rest of the item still scrolls the page. A handle with `delayTouch` keeps the
	// scroll: a finger waits for the touch delay on it, as on an item.
	const inlineStyle = $derived(
		`${item.isDisabled ? '' : `${delayTouch ? '' : 'touch-action: none; '}user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;`}${style ? ` ${style}` : ''}` ||
			undefined
	);
</script>

<div
	{...restProps}
	bind:this={handleRef}
	id={handleId}
	role="button"
	tabindex={item.isTabStop ? 0 : -1}
	aria-label={ariaLabel ?? root.getHandleLabel(item.label)}
	aria-labelledby={labelledBy}
	aria-describedby={item.isDisabled ? undefined : root.instructionsId}
	aria-disabled={item.isDisabled || undefined}
	class={className}
	style={inlineStyle}
	data-sortable-handle="true"
	data-dragging={item.isDragging || undefined}
	data-disabled={item.isDisabled || undefined}
	data-focused={focused || undefined}
	data-focus-visible={focusVisible || undefined}
	onpointerdown={handlePointerDown}
	onkeydown={handleKeyDown}
	onclick={handleClick}
	onfocus={handleFocus}
	onblur={handleBlur}
>
	{@render children?.()}
</div>
