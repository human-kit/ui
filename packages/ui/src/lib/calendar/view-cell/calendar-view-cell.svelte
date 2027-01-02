<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import { useCalendarContext } from '../root/context.svelte.js';
	import {
		focusWithModality,
		getInteractionModality,
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
	import { followPress, isPressKey, showPress } from '../../primitives/press.js';
	import { scrollToItem } from '../root/view-utils.js';

	// One cell of the year view or of the month view. The two views share the focus, the pointer
	// and the state attributes, and differ only in what a cell stands for.
	type CalendarViewCellProps = {
		kind: 'year' | 'month';
		/** `2026` for a year, `2026-12` for a month. */
		value: string;
		ariaLabel?: string;
		selected: boolean;
		current: boolean;
		today: boolean;
		disabled: boolean;
		roving: boolean;
		class?: string;
		onpick: () => void;
		onnavigate: (event: KeyboardEvent) => void;
		children: Snippet;
	};

	let {
		kind,
		value,
		ariaLabel,
		selected,
		current,
		today,
		disabled,
		roving,
		class: className = '',
		onpick,
		onnavigate,
		children
	}: CalendarViewCellProps = $props();

	const calendar = useCalendarContext();
	let element = $state<HTMLDivElement | undefined>(undefined);
	let hasFocus = $state(false);
	let isHovered = $state(false);
	let stopFollowing: (() => void) | undefined;
	const isFocusVisible = $derived(hasFocus && calendar.focusVisible);

	$effect(() => {
		// Each focus request is consumed once, so a cell that mounts later does not take the focus.
		const requestVersion = calendar.focusRequestVersion;
		if (!roving || !element) return;
		if (!calendar.consumeFocusRequest(requestVersion)) return;
		if (document.activeElement === element) return;
		const modality = getInteractionModality();
		focusWithModality(element, modality === 'virtual' ? 'keyboard' : modality, {
			preventScroll: true
		});
		const scroller = element.closest<HTMLElement>('[data-calendar-scroll]');
		if (scroller) scrollToItem(scroller, element, 'nearest');
	});

	function handleFocus() {
		hasFocus = true;
		if (element) {
			stopFollowing?.();
			stopFollowing = followFocusVisible(element, (visible) => calendar.setFocusVisible(visible));
			calendar.setFocusVisible(shouldShowFocusVisible(element));
		}
	}

	function handleBlur() {
		hasFocus = false;
		stopFollowing?.();
		stopFollowing = undefined;
		calendar.setFocusVisible(false);
	}

	function handleKeydown(event: KeyboardEvent) {
		trackInteractionModality(event, element ?? null);
		if (!isPressKey(event)) {
			// `Alt` or `Command` and an arrow go back in the history of the browser.
			const isHistory = (event.altKey || event.metaKey) && event.key.startsWith('Arrow');
			if (!isHistory) onnavigate(event);
			return;
		}
		event.preventDefault();
		calendar.setFocusVisible(true);
		// A pick opens the next view and moves the focus into it. A key that stays down would pick
		// there too, and go through the views to a day that the user did not choose.
		if (event.repeat || disabled) return;
		showPress(event, followPress);
		onpick();
	}

	function handlePointerdown(event: PointerEvent) {
		handleMousedown(event);
		showPress(event, followPress);
	}

	function handleMousedown(event: MouseEvent) {
		trackInteractionModality(event, element ?? null);
		calendar.setFocusVisible(false);
	}

	// A key ends the hover of a pointer at rest, also when the key scrolls another year under it.
	const hoverKey = {};
	const startHover = () => (isHovered = true);
	const endHover = () => (isHovered = false);

	function handlePointerenter(event: PointerEvent) {
		if (disabled || event.pointerType === 'touch') return;
		if (enterHoverRow(event, { key: hoverKey, start: startHover, stop: endHover })) startHover();
	}

	function handlePointerleave() {
		leaveHoverRow(hoverKey);
		endHover();
	}

	onDestroy(() => leaveHoverRow(hoverKey));

	// A press picks on `click`, which a scroll gesture never produces: a flick through the list on a
	// touch screen picks nothing.
	function handleClick() {
		if (!disabled) onpick();
	}
</script>

<td role="gridcell" aria-selected={selected} aria-disabled={disabled || undefined}>
	<div
		bind:this={element}
		class={className}
		role="button"
		tabindex={roving ? 0 : -1}
		data-year={kind === 'year' ? value : undefined}
		data-month={kind === 'month' ? value : undefined}
		data-selected={selected || undefined}
		data-current={current || undefined}
		data-today={today || undefined}
		data-disabled={disabled || undefined}
		data-hovered={(isHovered && !disabled) || undefined}
		data-focused={hasFocus || undefined}
		data-focus-visible={isFocusVisible || undefined}
		aria-label={ariaLabel}
		aria-disabled={disabled || undefined}
		aria-current={today ? 'date' : undefined}
		style={isFocusVisible ? undefined : 'outline: none;'}
		onpointerdown={handlePointerdown}
		onmousedown={handleMousedown}
		onpointerenter={handlePointerenter}
		onpointerleave={handlePointerleave}
		onclick={handleClick}
		onfocus={handleFocus}
		onblur={handleBlur}
		onkeydown={handleKeydown}
	>
		{@render children()}
	</div>
</td>
