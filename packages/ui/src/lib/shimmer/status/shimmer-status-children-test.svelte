<script lang="ts">
	import { Shimmer } from '../index.js';

	let { labels, interval = undefined }: { labels: string[]; interval?: number } = $props();
</script>

<Shimmer.Root data-testid="root">
	<Shimmer.Status {labels} {interval} data-testid="status">
		{#snippet children({ label, index })}{index + 1}/{labels.length} {label}{/snippet}
	</Shimmer.Status>
</Shimmer.Root>
