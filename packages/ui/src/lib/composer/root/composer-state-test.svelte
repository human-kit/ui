<script lang="ts">
	import { Composer } from '../index.js';
	import type { ComposerContext, ComposerValue } from './context.svelte.js';

	type Props = {
		initial?: ComposerValue;
		onContext?: (context: ComposerContext) => void;
		onValue?: (value: ComposerValue | undefined) => void;
		/** `bind:value`, or `value` with `onValueChange`. */
		mode?: 'bind' | 'controlled';
		/** What the parent keeps of a new value. */
		keep?: (next: ComposerValue) => ComposerValue;
	};

	let { initial, onContext, onValue, mode = 'bind', keep }: Props = $props();

	// A deep `$state`, as a consumer writes it: the bound value is a proxy.
	// svelte-ignore state_referenced_locally
	let value = $state<ComposerValue | undefined>(initial);
	let context = $state<ComposerContext>();

	$effect(() => {
		if (context) onContext?.(context);
	});
	$effect(() => {
		onValue?.($state.snapshot(value) as ComposerValue | undefined);
	});

	/** Sets the value from outside the composer. */
	export function set(next: ComposerValue | undefined) {
		value = next;
	}

	/** The bound value, as a plain object. */
	export function get(): ComposerValue | undefined {
		return $state.snapshot(value) as ComposerValue | undefined;
	}
</script>

{#if mode === 'bind' && keep}
	<Composer.Root bind:value={() => value, (next) => (value = next && keep(next))} bind:context>
		<Composer.Content aria-label="Message" data-testid="content" />
	</Composer.Root>
{:else if mode === 'bind'}
	<Composer.Root bind:value bind:context>
		<Composer.Content aria-label="Message" data-testid="content" />
	</Composer.Root>
{:else}
	<Composer.Root {value} onValueChange={(next) => (value = keep?.(next) ?? next)} bind:context>
		<Composer.Content aria-label="Message" data-testid="content" />
	</Composer.Root>
{/if}
