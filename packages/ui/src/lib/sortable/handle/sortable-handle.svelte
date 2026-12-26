<script lang="ts">
	import { untrack } from 'svelte';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { followPress, showPress } from '../../primitives/press.js';
	import {
		useSortableItemContext,
		useSortableListContext,
		useSortableRootContext
	} from '../root/context.js';
	import type { SortableHandleProps } from '../types.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	/**
	 * Sortable.Handle — the part of an item that starts a drag.
	 *
	 * With a handle, only the handle starts a drag, and the rest of the item keeps its clicks, its
	 * text selection and its scroll. The handle is the tab stop of the item, and it is a button for
	 * a screen reader. It blocks the scroll of a finger, thus a drag from it starts at once.
	 */
	const domId = $props.id();

	// No default values here: a default makes a closure per prop on every handle.
	let {
		'aria-label': ariaLabel,
		delayTouch,
		children,
		class: className,
		element = $bindable(),
		style,
		onpointerdown,
		onkeydown,
		onclick,
		...restProps
	}: SortableHandleProps = $props();

	const root = useSortableRootContext('Sortable.Handle');
	const list = useSortableListContext('Sortable.Handle');
	const item = useSortableItemContext('Sortable.Handle');

	// 0: no focus. 1: the focus. 2: the focus, with a ring.
	let focus = $state(0);
	let node: HTMLDivElement | null = null;
	let stopFocusVisible: (() => void) | null = null;

	const unregister = item.registerHandle(() => node);
	$effect(() => () => {
		unregister();
		untrack(() => stopFocusVisible?.());
	});

	const handleId = `sortable-handle-${domId}`;

	// A getter, not a call in the template: a call there makes a derived per handle.
	const view = {
		get label() {
			return ariaLabel ?? root.getHandleLabel(item.text);
		}
	};

	function setNode(value: HTMLDivElement | null) {
		node = value;
		element = value;
	}

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerdown?.(event);
		if (event.defaultPrevented) return;
		showPress(event, followPress);
		root.pressSource(event, list.id, item.id, { handle: true, delayTouch });
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeydown?.(event);
		showPress(event, followPress);
		root.keySource(event, list.id, item.id);
	}

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		root.clickSource(event, list.id, item.id);
	}

	function setFocus(focused: boolean, visible: boolean) {
		focus = focused ? (visible ? 2 : 1) : 0;
		item.setSourceFocus(focused, focused && visible);
	}

	// `focusin` and `focusout` are delegated: no listener per handle. An `onfocus` or `onblur`
	// of the consumer goes to the element with the other props.
	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (consumerPrevents(restProps.onfocusin, event)) return;
		if (!node || event.target !== node) return;
		trackInteractionModality(event, node);
		list.setActiveItem(item.id);
		setFocus(true, shouldShowFocusVisible(node));
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(node, (visible) => setFocus(focus !== 0, visible));
	}

	function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (consumerPrevents(restProps.onfocusout, event)) return;
		if (event.target !== node) return;
		stopFocusVisible?.();
		stopFocusVisible = null;
		setFocus(false, false);
		root.blurSource(event, item.id);
	}

	// `touch-action: none`: a press on the handle is always a drag, never a scroll. The handle is
	// small, thus a swipe on the rest of the item still scrolls the page. A handle with `delayTouch`
	// keeps the scroll: a finger waits for the touch delay on it, as on an item.
</script>

<div
	{...restProps}
	bind:this={() => node, setNode}
	id={handleId}
	role="button"
	tabindex={item.isTabStop ? 0 : -1}
	aria-label={view.label}
	aria-labelledby={ariaLabel || item.text ? undefined : `${handleId} ${item.elementId}`}
	aria-describedby={item.disabled ? undefined : root.instructionsId}
	aria-disabled={item.disabled || undefined}
	class={className === undefined ? '' : className}
	style={`${item.disabled ? '' : `${delayTouch ? '' : 'touch-action: none; '}user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;`}${style ? ` ${style}` : ''}` ||
		undefined}
	data-sortable-handle="true"
	data-dragging={item.isDragging || undefined}
	data-disabled={item.disabled || undefined}
	data-focused={focus !== 0 || undefined}
	data-focus-visible={focus === 2 || undefined}
	onpointerdown={handlePointerDown}
	onkeydown={handleKeyDown}
	onclick={handleClick}
	onfocusin={handleFocus}
	onfocusout={handleBlur}
>
	{@render children?.()}
</div>
