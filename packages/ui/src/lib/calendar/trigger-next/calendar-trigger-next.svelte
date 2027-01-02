<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import {
		CALENDAR_NEXT_PAGE,
		CALENDAR_NEXT_YEAR,
		localize
	} from '../../internal/localized-strings.js';
	import { useCalendarContext } from '../root/context.svelte.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	type CalendarTriggerNextProps = Omit<
		HTMLButtonAttributes,
		'children' | 'class' | 'disabled' | 'aria-disabled'
	> & {
		class?: string;
		children?: Snippet;
	};

	let { children, class: className = '', ...restProps }: CalendarTriggerNextProps = $props();

	const calendar = useCalendarContext();
	// Also disabled when the next page is entirely after `maxValue`, so users
	// cannot navigate forever into fully-disabled months.
	const isDisabled = $derived(calendar.isDisabled || calendar.isNextPageDisabled);
	// In the month view the trigger moves the year, and in the year view it is disabled.
	const defaultAriaLabel = $derived(
		localize(calendar.locale, calendar.view === 'months' ? CALENDAR_NEXT_YEAR : CALENDAR_NEXT_PAGE)
	);

	function handleClick(event: MouseEvent) {
		if (consumerPrevents(restProps.onclick, event)) return;
		if (isDisabled) return;
		const hasFocus = (event.currentTarget as HTMLElement).matches(':focus');
		calendar.goToNextPage();
		// The last page disables the trigger, and a disabled button gives the focus to the page.
		if (hasFocus && calendar.isNextPageDisabled) calendar.requestFocus();
	}
</script>

<ButtonRoot
	type="button"
	class={className}
	aria-label={defaultAriaLabel}
	disabled={isDisabled}
	{...restProps}
	onclick={handleClick}
>
	{#if children}
		{@render children()}
	{:else}
		Next
	{/if}
</ButtonRoot>
