<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { useSwitchContext } from '../root/context.js';
	import { syncedContent } from '../../primitives/checkable.svelte.js';
	import { SwitchThumbState } from '../root/switch-state.svelte.js';

	type SwitchThumbProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
		/** The content of the thumb. */
		children?: Snippet;
		class?: string;
	};

	// The props object itself, not a rest proxy: the thumb reads every prop from it.
	let { ...props }: SwitchThumbProps = $props();

	// svelte-ignore state_referenced_locally
	const thumb = new SwitchThumbState(
		props.valueOf() as Record<string, unknown>,
		useSwitchContext()
	);

	// The client renders the thumb without a spread (see `syncRest`); the server renders the same
	// attributes with one.
	const render = browser ? clientThumb : serverThumb;
</script>

{#snippet clientThumb(thumb: SwitchThumbState)}
	<span data-switch-thumb="true" aria-hidden="true">{@render syncedContent(thumb)}</span>
{/snippet}

{#snippet serverThumb(thumb: SwitchThumbState)}
	<span {...thumb.serverAttributes({ 'data-switch-thumb': 'true', 'aria-hidden': 'true' })}
		>{@render (thumb.props.children as Snippet | undefined)?.()}</span
	>
{/snippet}

{@render render(thumb)}
