<script lang="ts" module>
	// The attributes that the item renders itself. A prop of the same name replaces one, as the
	// spread after them did (see `syncOver`). A handler of the consumer runs as a listener of its
	// own, next to the one of the item.
	const OWN_PROPS: ReadonlySet<string> = new Set([
		'role',
		'id',
		'class',
		'tabindex',
		'aria-selected',
		'aria-disabled',
		'data-navigation-item',
		'data-item-id',
		'data-item-id-type',
		'data-selected',
		'data-disabled',
		'data-focused',
		'data-focus-visible',
		'data-hovered',
		'data-pressed'
	]);
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useListBoxContext } from '../root/context.js';
	import { onMount, untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { followPress } from '../../primitives/press.js';
	import { stopRest, syncOver, type OverOwner } from '../../primitives/rest-props.svelte.js';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
	import {
		focusWithModality,
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';

	/**
	 * Props for the ListBox.Item component.
	 */
	type ListBoxItemProps = Omit<HTMLAttributes<HTMLDivElement>, 'id' | 'children'> & {
		/** The unique identifier of this item. The component uses it for the selection. */
		id: string | number;
		/** The text for the typeahead. If you give none, the component reads it from the content. */
		textValue?: string;
		/**
		 * Disables this item. The user cannot select it.
		 * @default false
		 */
		disabled?: boolean;
		/**
		 * The CSS class names of the item element.
		 * @default ''
		 */
		class?: string;
		/** The content of the item. */
		children?: Snippet;

		// Override props for composition (e.g., ComboBox.Item wrapping ListBox.Item)
		/** Replaces the id that the component makes. Use it when your component needs its own id. */
		customId?: string;
		/**
		 * Stops the DOM focus control. With `true`, the component sets no tabindex and it ignores the
		 * focus events.
		 * @default false
		 */
		disableFocusHandling?: boolean;
		/** Replaces the focused state. With this prop, the component uses your value and not its own. */
		isFocusedOverride?: boolean;
		/** Replaces the focus-visible state. */
		isFocusVisibleOverride?: boolean;
		/**
		 * Replaces the selection behavior. With this prop, the component calls it and does not do its
		 * own selection.
		 */
		onItemSelect?: (id: string | number, label: string) => void;
		/**
		 * The component calls it with the text value when the item goes into the DOM. That text comes
		 * from the prop or from the content.
		 */
		onResolvedTextValue?: (label: string) => void;
		/** The component calls it when the pointer must move the logical focus to this item. */
		onItemHoverStart?: (id: string | number, label: string) => void;
		/**
		 * Scrolls this item into the viewport when it gets the focus. Use it with a virtual focus.
		 * @default false
		 */
		scrollOnFocus?: boolean;
		/**
		 * A second disabled state, from the parent.
		 * @default false
		 */
		isParentDisabled?: boolean;
		/** Replaces the pressed state. With this prop, the component uses your value and not its own. */
		pressed?: boolean;
		/**
		 * The attributes and handlers of a component that wraps the item, which the item renders in
		 * place of its other props. The wrapper passes the props of the item by name, and the rest
		 * through this prop. Do not use a spread: with a spread, each read of a prop goes through the
		 * merged object. A long list pays that cost on each item.
		 */
		forwardedProps?: Record<string | symbol, unknown>;
	};

	let {
		id,
		textValue,
		disabled,
		class: className,
		children,
		// Override props
		customId,
		disableFocusHandling,
		isFocusedOverride,
		isFocusVisibleOverride,
		onItemSelect,
		onResolvedTextValue,
		onItemHoverStart,
		scrollOnFocus,
		isParentDisabled,
		pressed: pressedOverride,
		onpointerover,
		onpointerout,
		onmouseover,
		onmouseout,
		onfocusin,
		onfocusout,
		forwardedProps,
		...restProps
	}: ListBoxItemProps = $props();

	const listboxCtx = useListBoxContext();

	let elementRef: HTMLElement;
	// The element is in the page: `hostContent` handed it over and has not taken it back.
	let connected = false;

	// Renders the children and hands over the element in one effect, in place of `bind:this` and
	// the block of a `{@render}` (see `hostContent`). The props of the consumer go to the
	// element by hand, not with a spread (see `syncRest`): a spread is an attribute effect per
	// item that diffs every attribute and handler on each change.
	const host: ContentHost & OverOwner = {
		rest: null,
		get content() {
			return children;
		},
		connect(element) {
			connected = !!element;
			if (element) elementRef = element as HTMLElement;
			// Gone for good, unless the same effect renders a new snippet right away.
			else if (host.rest) queueMicrotask(() => connected || stopRest(host));
		}
	};

	let subscribedSelection = $state<boolean | null>(null);
	let isFocused = $state(false);
	let isFocusVisible = $state(false);
	let listFocusVisible = $state(false);
	let isHovered = $state(false);
	let isPressed = $state(false);
	let pressedKey: 'Enter' | 'Space' | null = $state(null);
	// Not state: only the handlers read it.
	let suppressNextFocusVisible = false;

	// Computed when read, not kept per item: a list renders many of them.
	const isFocusedComputed = () => (isFocusedOverride !== undefined ? isFocusedOverride : isFocused);
	const isSelected = () => subscribedSelection ?? listboxCtx.isSelected(id);
	const isDisabledComputed = () => disabled || listboxCtx.disabledKeys.has(id) || isParentDisabled;
	const isPressedComputed = () =>
		(pressedOverride !== undefined ? Boolean(pressedOverride) : isPressed) && !isDisabledComputed();
	const isFocusVisibleComputed = () =>
		isFocusVisibleOverride !== undefined ? isFocusVisibleOverride : isFocusVisible;
	const isActiveFocusVisible = () =>
		isFocusVisibleOverride !== undefined
			? isFocusVisibleOverride
			: isFocusedComputed() && listFocusVisible;
	const showFocusVisible = () => isActiveFocusVisible() && !isHovered;
	const showHovered = () => isHovered && !isActiveFocusVisible();

	// What the template renders, read through getters: Svelte keeps a derived for each function
	// call in a template, which is nine signals per item for values that are cheap to compute.
	const view = {
		/**
		 * Applies the props of the consumer; read last in the template effect of the element, so
		 * that a prop replaces the attribute of the same name that the template just set.
		 */
		get sync() {
			if (connected) syncOver(host, elementRef, forwardedProps ?? restProps, OWN_PROPS);
			return undefined;
		},
		get tabIndex() {
			return disableFocusHandling ? undefined : isFocusedComputed() ? 0 : -1;
		},
		get selected() {
			return isSelected();
		},
		get disabled() {
			return isDisabledComputed() || undefined;
		},
		get focused() {
			return isFocusedComputed() || undefined;
		},
		get focusVisible() {
			return showFocusVisible() || undefined;
		},
		get hovered() {
			return showHovered() || undefined;
		},
		get pressed() {
			return isPressedComputed() || undefined;
		}
	};

	// The pointer went down on this item and is still down. Not state: only the handlers read it.
	let holdsPointer = false;
	const rowKey = {};

	let unsubscribeSelection: (() => void) | null = null;
	let unsubscribeFocus: (() => void) | null = null;
	let unsubscribeFocusVisible: (() => void) | null = null;

	function getResolvedTextValue() {
		return textValue || elementRef?.textContent?.trim() || String(id);
	}

	untrack(() => {
		listboxCtx.registerItem(id, textValue ?? String(id));
	});

	onMount(() => {
		const computedTextValue = getResolvedTextValue();

		// Update the render-time registration with the mounted element.
		listboxCtx.registerItem(id, computedTextValue, elementRef);
		onResolvedTextValue?.(computedTextValue);

		unsubscribeSelection = listboxCtx.subscribeToItem(id, (selected) => {
			subscribedSelection = selected;
		});

		// Only subscribe to ListBox focus if focus handling is enabled
		if (!disableFocusHandling) {
			unsubscribeFocus = listboxCtx.subscribeToFocus(id, (focused) => {
				isFocused = focused;
			});
			unsubscribeFocusVisible = listboxCtx.subscribeToFocusVisible((visible) => {
				listFocusVisible = visible;
			});
			listboxCtx.keyboardNav.updateItems();
		}

		// The cleanup of the mount rather than an `onDestroy`, which is one more effect per item.
		return () => {
			leaveHoverRow(rowKey);
			listboxCtx.unregisterItem(id);
			unsubscribeSelection?.();
			unsubscribeFocus?.();
			unsubscribeFocusVisible?.();
		};
	});

	// The disabled and the focus state of the item, kept in line.
	function syncInteractionState() {
		if (isDisabledComputed()) {
			clearPressedState();
			isHovered = false;
			isFocusVisible = false;
			return;
		}

		if (!isFocusedComputed()) {
			if (pressedKey !== null) {
				clearPressedState();
			}
			return;
		}

		if (listFocusVisible || isFocusVisibleComputed()) {
			isHovered = false;
		}
	}

	// One effect for the state above and the scroll: one effect less per item.
	$effect(() => {
		syncInteractionState();

		// Then it scrolls into view when it gets the focus, if enabled.
		//
		// Not in a virtualized list: there the scroll is the list's, which places the row against
		// the whole collection — including rows that aren't mounted. An item pulling itself to
		// the nearest edge afterwards undid that placement, which is what left the row the list
		// had just opened on stuck against the bottom edge.
		if (!scrollOnFocus || listboxCtx.isVirtualized()) return;

		if (isFocusedComputed() && isFocusVisibleComputed() && elementRef) {
			requestAnimationFrame(() => {
				elementRef?.scrollIntoView({ block: 'nearest' });
			});
		}
	});

	function startPointerPress() {
		isPressed = holdsPointer = true;
		pressedKey = null;
	}

	// A mouse that comes back to the item it pressed, with its button down, presses it again. A
	// press that started on another item does not follow the mouse here.
	function restorePress(event: MouseEvent) {
		if ((event.buttons & 1) !== 1) holdsPointer = false;
		else if (pressedKey === null) isPressed = holdsPointer;
	}

	function clearPressedState() {
		isPressed = holdsPointer = false;
		pressedKey = null;
	}

	function listboxHasDomFocus() {
		const root = elementRef?.closest('[role="listbox"]');
		return !!root && !!document.activeElement && root.contains(document.activeElement);
	}

	function applyPointerFocusState() {
		suppressNextFocusVisible = true;
		listboxCtx.setFocusVisible(false);
		listboxCtx.setFocusedId(id);
		listboxCtx.keyboardNav.setCurrentId(id);
		// Only move real DOM focus on hover when focus is already inside the
		// listbox; otherwise hovering would steal focus from elsewhere on the page.
		if (elementRef && listboxHasDomFocus()) {
			focusWithModality(elementRef, 'pointer');
		}
	}

	function transferHoverFocus() {
		const label = getResolvedTextValue();
		if (onItemHoverStart) {
			onItemHoverStart(id, label);
		} else if (!disableFocusHandling) {
			applyPointerFocusState();
			requestAnimationFrame(() => {
				if (isHovered && !isDisabledComputed()) {
					applyPointerFocusState();
				}
			});
		}
	}

	function handleClick(event: MouseEvent) {
		if (isDisabledComputed()) return;

		const label = getResolvedTextValue();

		// Shift+click also drags the browser's own text selection across the rows it spans,
		// which paints the whole range blue on top of the widget's own selection styling.
		if (event.shiftKey) {
			window.getSelection()?.removeAllRanges();
		}

		if (!disableFocusHandling && elementRef) {
			suppressNextFocusVisible = true;
			isFocusVisible = false;
			listboxCtx.setFocusVisible(false);
			listboxCtx.setFocusedId(id);
			listboxCtx.keyboardNav.setCurrentId(id);
			focusWithModality(elementRef, 'pointer');
		}

		// Use custom select handler if provided, otherwise use listbox default
		if (onItemSelect) {
			onItemSelect(id, label);
		} else {
			listboxCtx.selectWithModifiers(id, {
				shift: event.shiftKey,
				ctrlOrMeta: event.ctrlKey || event.metaKey
			});
		}

		if (!disableFocusHandling) {
			listboxCtx.keyboardNav.setCurrentId(id);
		}
	}

	function handleFocus() {
		if (isDisabledComputed()) return;
		isFocusVisible = suppressNextFocusVisible ? false : shouldShowFocusVisible(elementRef);
		suppressNextFocusVisible = false;
		if (isFocusVisible) {
			isHovered = false;
		}
		if (!disableFocusHandling) {
			listboxCtx.setFocusVisible(isFocusVisible);
			listboxCtx.setFocusedId(id);
		}
	}

	function handleBlur() {
		isFocusVisible = false;
		if (!disableFocusHandling && listboxCtx.isFocused(id)) {
			listboxCtx.setFocusVisible(false);
			listboxCtx.setFocusedId(null);
		}
	}

	function handlePointerDown(event: PointerEvent) {
		trackInteractionModality(event, elementRef);
		isFocusVisible = false;
		if (!disableFocusHandling) {
			listboxCtx.setFocusVisible(false);
		}

		if (isDisabledComputed()) {
			event.preventDefault();
			clearPressedState();
			return;
		}

		if (event.button !== 0) return;
		startPointerPress();
		followPress(event, clearPressedState);
	}

	function handlePointerUp(event: PointerEvent) {
		if (event.button !== 0) return;
		clearPressedState();
	}

	// `enter`/`leave` and `focus`/`blur` are read from `over`/`out` and `focusin`/`focusout`, which
	// Svelte delegates to one listener at the root of the app: an item adds no listener of its own.
	type Handler = ((event: Event) => void) | null | undefined;

	function crossesBoundary(event: MouseEvent) {
		const related = event.relatedTarget as Node | null;
		return !related || !elementRef?.contains(related);
	}

	/** Whether the event starts the hover: a still pointer after a key press does not. */
	function startsHover(event: MouseEvent) {
		return (
			crossesBoundary(event) &&
			enterHoverRow(event, {
				key: rowKey,
				start: handleMouseEnter,
				stop: () => {
					isHovered = false;
				}
			})
		);
	}

	function handlePointerOver(event: PointerEvent) {
		(onpointerover as Handler)?.(event);
		if (startsHover(event)) handlePointerEnter(event);
	}

	function handlePointerOut(event: PointerEvent) {
		(onpointerout as Handler)?.(event);
		if (crossesBoundary(event)) handlePointerLeave();
	}

	function handleMouseOver(event: MouseEvent) {
		(onmouseover as Handler)?.(event);
		if (startsHover(event)) handleMouseEnter(event);
	}

	function handleMouseOut(event: MouseEvent) {
		(onmouseout as Handler)?.(event);
		if (crossesBoundary(event)) handleMouseLeave();
	}

	function handleFocusIn(event: FocusEvent) {
		(onfocusin as Handler)?.(event);
		if (event.target === elementRef) handleFocus();
	}

	function handleFocusOut(event: FocusEvent) {
		(onfocusout as Handler)?.(event);
		if (event.target === elementRef) handleBlur();
	}

	function handlePointerEnter(event: MouseEvent) {
		if (isDisabledComputed()) return;

		trackInteractionModality(event, elementRef);
		if (!disableFocusHandling) {
			listboxCtx.setFocusVisible(false);
		}
		transferHoverFocus();

		restorePress(event);
	}

	function handlePointerLeave() {
		if (pressedKey === null) {
			isPressed = false;
		}
	}

	function handleMouseEnter(event: MouseEvent) {
		if (isDisabledComputed()) return;
		handlePointerEnter(event);
		isHovered = true;
		isFocusVisible = false;
	}

	function handleMouseLeave() {
		leaveHoverRow(rowKey);
		isHovered = false;
		if (pressedKey === null) {
			isPressed = false;
		}
	}

	// Keyboard is handled by parent container
	function handleKeydown(event: KeyboardEvent) {
		// In a virtualized list the root's own handler runs first and may move the window: by the
		// time the event reaches this row, the row can be gone, with its state torn down.
		if (!elementRef?.isConnected) return;
		trackInteractionModality(event, elementRef);
		if (isFocusedComputed()) {
			isHovered = false;
			isFocusVisible = true;
			if (!disableFocusHandling) {
				listboxCtx.setFocusVisible(true);
			}
		}

		const key =
			event.key === 'Enter'
				? 'Enter'
				: event.key === ' ' || event.key === 'Spacebar'
					? 'Space'
					: null;

		if (!key) return;

		if (isDisabledComputed()) {
			event.preventDefault();
			clearPressedState();
			return;
		}

		if (event.repeat && isPressed && pressedKey === key) return;

		isPressed = true;
		pressedKey = key;
	}

	function handleKeyup(event: KeyboardEvent) {
		const key =
			event.key === 'Enter'
				? 'Enter'
				: event.key === ' ' || event.key === 'Spacebar'
					? 'Space'
					: null;

		if (!key) return;

		if (isDisabledComputed()) {
			event.preventDefault();
			clearPressedState();
			return;
		}

		if (pressedKey === key) {
			clearPressedState();
		}
	}

	function handleMouseDown(event: MouseEvent) {
		trackInteractionModality(event, elementRef);
		isFocusVisible = false;
		if (!disableFocusHandling) {
			listboxCtx.setFocusVisible(false);
		}

		// Prevent focus stealing when used in ComboBox (disableFocusHandling=true)
		// This keeps the focus on the input while allowing click selection
		if (isDisabledComputed()) {
			event.preventDefault();
			clearPressedState();
			return;
		}

		if (event.button === 0) {
			startPointerPress();
		}

		if (disableFocusHandling) {
			event.preventDefault();
		}
	}

	function handleMouseUp(event: MouseEvent) {
		if (event.button !== 0) return;
		if (pressedKey === null) {
			clearPressedState();
		}
	}

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? itemClient : itemServer;
</script>

{#snippet itemClient()}
	<div
		role="option"
		id={customId ?? `listbox-item-${id}`}
		class={className ?? ''}
		tabindex={view.tabIndex}
		aria-selected={view.selected}
		aria-disabled={view.disabled}
		data-navigation-item={!disableFocusHandling || undefined}
		data-item-id={id}
		data-item-id-type={typeof id === 'number' ? 'number' : 'string'}
		data-selected={view.selected || undefined}
		data-disabled={view.disabled}
		data-focused={view.focused}
		data-focus-visible={view.focusVisible}
		data-hovered={view.hovered}
		data-pressed={view.sync ?? view.pressed}
		onpointerdown={handlePointerDown}
		onpointerup={handlePointerUp}
		onpointerover={handlePointerOver}
		onpointerout={handlePointerOut}
		onmousedown={handleMouseDown}
		onmouseup={handleMouseUp}
		onclick={handleClick}
		onkeydown={handleKeydown}
		onkeyup={handleKeyup}
		onfocusin={handleFocusIn}
		onfocusout={handleFocusOut}
		onmouseover={handleMouseOver}
		onmouseout={handleMouseOut}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet itemServer()}
	<div
		role="option"
		id={customId ?? `listbox-item-${id}`}
		class={className ?? ''}
		tabindex={view.tabIndex}
		aria-selected={view.selected}
		aria-disabled={view.disabled}
		data-navigation-item={!disableFocusHandling || undefined}
		data-item-id={id}
		data-item-id-type={typeof id === 'number' ? 'number' : 'string'}
		data-selected={view.selected || undefined}
		data-disabled={view.disabled}
		data-focused={view.focused}
		data-focus-visible={view.focusVisible}
		data-hovered={view.hovered}
		data-pressed={view.pressed}
		{...forwardedProps ?? restProps}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{@render render()}
