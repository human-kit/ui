<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { CALENDAR_PREVIOUS_PAGE, localize } from '../../internal/localized-strings.js';
	import { useCalendarContext } from '../root/context.svelte.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	type CalendarTriggerPreviousProps = Omit<
		HTMLButtonAttributes,
		'children' | 'class' | 'disabled' | 'aria-disabled'
	> & {
		class?: string;
		children?: Snippet;
	};

	let { children, class: className = '', ...restProps }: CalendarTriggerPreviousProps = $props();

	const calendar = useCalendarContext();
	// Also disabled when the previous page is entirely before `minValue`, so
	// users cannot navigate forever into fully-disabled months.
	const isDisabled = $derived(calendar.isDisabled || calendar.isPreviousPageDisabled);
	const defaultAriaLabel = $derived(localize(calendar.locale, CALENDAR_PREVIOUS_PAGE));

	function handleClick(event: MouseEvent) {
		if (consumerPrevents(restProps.onclick, event)) return;
		if (isDisabled) return;
		calendar.goToPreviousPage();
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
		Prev
	{/if}
</ButtonRoot>
