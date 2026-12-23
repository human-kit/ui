<!-- A composer whose props are all in one object, with or without a binding of the value. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { Composer } from '../index.js';
	import type { ComposerRootProps } from '../types.js';
	import type { ComposerContext, ComposerValue } from './context.svelte.js';

	type Props = {
		more?: Partial<ComposerRootProps>;
		/** Also change a prop of the object in each `onValueChange`. */
		counts?: boolean;
		/** Bind the value to a state of this component. The function gives a way to read and write it. */
		onBound?: (held: { value: ComposerValue | undefined }) => void;
		onContext?: (context: ComposerContext) => void;
	};

	let { more = {}, counts = false, onBound, onContext }: Props = $props();
	const held = $state({ value: untrack(() => more.value) });
	untrack(() => onBound?.(held));
	let count = $state(0);
	const all = $derived(
		counts
			? {
					...more,
					// As an object in the markup: a new one each time.
					value: more.value && $state.snapshot(more.value),
					placeholder: `${count} changes`,
					'data-n': count,
					onValueChange: () => count++
				}
			: more
	);

	let context = $state<ComposerContext>();
	$effect(() => {
		if (context) onContext?.(context);
	});
</script>

{#if onBound}
	<Composer.Root {...all} bind:value={held.value} bind:context data-testid="root">
		<Composer.Content aria-label="Message" data-testid="content" />
	</Composer.Root>
{:else}
	<Composer.Root {...all} bind:context data-testid="root">
		<Composer.Content aria-label="Message" data-testid="content" />
	</Composer.Root>
{/if}
