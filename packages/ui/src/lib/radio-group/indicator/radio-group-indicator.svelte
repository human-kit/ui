<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { syncedContent } from '../../primitives/checkable.svelte.js';
	import { useRadioGroupItemContext } from '../item/context.js';
	import { RadioIndicatorState } from '../item/radio-item-state.svelte.js';

	type RadioGroupIndicatorProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
		/**
		 * Keeps the indicator in the DOM while the radio is not checked, for exit animations.
		 * @default false
		 */
		forceMount?: boolean;
		/** The mark itself. */
		children?: Snippet;
		class?: string;
	};

	// The props object itself, not a rest proxy: the indicator reads every prop from it.
	let { ...props }: RadioGroupIndicatorProps = $props();

	const radio = useRadioGroupItemContext();
	// svelte-ignore state_referenced_locally
	const indicator = new RadioIndicatorState(props.valueOf() as Record<string, unknown>, radio);

	// The client renders the indicator without a spread (see `syncRest`); the server renders the
	// same attributes with one.
	const render = browser ? clientIndicator : serverIndicator;
</script>

{#snippet clientIndicator(indicator: RadioIndicatorState)}
	<span data-radio-group-indicator="true">{@render syncedContent(indicator)}</span>
{/snippet}

{#snippet serverIndicator(indicator: RadioIndicatorState)}
	<span {...indicator.serverAttributes({ 'data-radio-group-indicator': 'true' })}
		>{@render (indicator.props.children as Snippet | undefined)?.()}</span
	>
{/snippet}

{#if props.forceMount || radio.isChecked}
	{@render render(indicator)}
{/if}
