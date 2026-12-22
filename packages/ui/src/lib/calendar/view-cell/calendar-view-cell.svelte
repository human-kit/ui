<script lang="ts">
	import type { Snippet } from 'svelte';
	import { useCalendarContext } from '../root/context.svelte.js';
	import {
		focusWithModality,
		getInteractionModality,
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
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
		switch (event.key) {
			case 'Enter':
			case ' ':
			case 'Spacebar':
				event.preventDefault();
				calendar.setFocusVisible(true);
				if (!disabled) onpick();
				return;
			default:
				onnavigate(event);
		}
	}

	function handlePointerdown(event: Event) {
		trackInteractionModality(event, element ?? null);
		calendar.setFocusVisible(false);
	}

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
		data-focused={hasFocus || undefined}
		data-focus-visible={isFocusVisible || undefined}
		aria-label={ariaLabel}
		aria-disabled={disabled || undefined}
		aria-current={today ? 'date' : undefined}
		style={isFocusVisible ? undefined : 'outline: none;'}
		onpointerdown={handlePointerdown}
		onmousedown={handlePointerdown}
		onclick={handleClick}
		onfocus={handleFocus}
		onblur={handleBlur}
		onkeydown={handleKeydown}
	>
		{@render children()}
	</div>
</td>
