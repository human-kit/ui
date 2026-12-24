<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { CALENDAR_NEXT_PAGE, localize } from '../../internal/localized-strings.js';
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
	const defaultAriaLabel = $derived(localize(calendar.locale, CALENDAR_NEXT_PAGE));

	function handleClick(event: MouseEvent) {
		if (consumerPrevents(restProps.onclick, event)) return;
		if (isDisabled) return;
		calendar.goToNextPage();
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
