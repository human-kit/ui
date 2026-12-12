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
		...restProps
	}: SortableHandleProps = $props();

	const root = useSortableRootContext('Sortable.Handle');
	const list = useSortableListContext('Sortable.Handle');
	const item = useSortableItemContext('Sortable.Handle');

	let focused = $state(false);
	let focusVisible = $state(false);
	let stopFocusVisible: (() => void) | null = null;

	const unregister = item.registerHandle(() => element);
	$effect(() => () => {
		unregister();
		untrack(() => stopFocusVisible?.());
	});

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

	// `focusin` and `focusout` are delegated: no listener per handle. An `onfocus` or `onblur`
	// of the consumer goes to the element with the other props.
	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (!element || event.target !== element) return;
		trackInteractionModality(event, element);
		list.setActiveItem(item.id);
		setFocus(true, shouldShowFocusVisible(element));
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(element, (visible) => setFocus(focused, visible));
	}

	function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (event.target !== element) return;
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
	bind:this={element}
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
	onfocusin={handleFocus}
	onfocusout={handleBlur}
>
	{@render children?.()}
</div>
