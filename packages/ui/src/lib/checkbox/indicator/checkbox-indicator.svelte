<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { syncedContent } from '../../primitives/checkable.svelte.js';
	import { useCheckboxContext } from '../root/context.js';
	import { CheckboxIndicatorState } from '../root/checkbox-state.svelte.js';

	type CheckboxIndicatorProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
		/**
		 * Keeps the indicator in the DOM even while the checkbox is unchecked.
		 * @default false
		 */
		forceMount?: boolean;
		children?: Snippet;
		class?: string;
	};

	// The props object itself, not a rest proxy: the indicator reads every prop from it.
	let { ...props }: CheckboxIndicatorProps = $props();

	const checkbox = useCheckboxContext();
	// svelte-ignore state_referenced_locally
	const indicator = new CheckboxIndicatorState(
		props.valueOf() as Record<string, unknown>,
		checkbox
	);

	// The client renders the indicator without a spread (see `syncRest`); the server renders the
	// same attributes with one.
	const render = browser ? clientIndicator : serverIndicator;
</script>

{#snippet clientIndicator(indicator: CheckboxIndicatorState)}
	<span data-checkbox-indicator="true">{@render syncedContent(indicator)}</span>
{/snippet}

{#snippet serverIndicator(indicator: CheckboxIndicatorState)}
	<span {...indicator.serverAttributes({ 'data-checkbox-indicator': 'true' })}
		>{@render (indicator.props.children as Snippet | undefined)?.()}</span
	>
{/snippet}

{#if props.forceMount || checkbox.state !== 'unchecked'}
	{@render render(indicator)}
{/if}
