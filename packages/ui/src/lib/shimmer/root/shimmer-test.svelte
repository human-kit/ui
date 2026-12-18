<script lang="ts">
	import { Shimmer } from '../index.js';

	let {
		active = true,
		duration = undefined,
		text = 'Thinking',
		labels = undefined,
		interval = undefined,
		loop = undefined,
		elapsed = false,
		startedAt = undefined,
		endedAt = undefined,
		format = undefined,
		style = undefined,
		mounted = true
	}: {
		active?: boolean;
		duration?: number;
		text?: string | null;
		labels?: string[];
		interval?: number;
		loop?: boolean;
		elapsed?: boolean;
		startedAt?: Date | number;
		endedAt?: Date | number;
		format?: (seconds: number) => string;
		style?: string;
		mounted?: boolean;
	} = $props();

	let root = $state<HTMLSpanElement | null>(null);
</script>

{#if mounted}
	<Shimmer.Root {active} {duration} {style} data-testid="root" class="shimmer" bind:element={root}>
		{#if text !== null}
			<Shimmer.Text data-testid="text" class="text">{text}</Shimmer.Text>
		{/if}
		{#if labels}
			<Shimmer.Status {labels} {interval} {loop} data-testid="status" />
		{/if}
		{#if elapsed}
			<Shimmer.Elapsed {startedAt} {endedAt} {format} data-testid="elapsed" />
		{/if}
	</Shimmer.Root>
{/if}
<span data-testid="root-tag">{root?.tagName ?? 'none'}</span>
