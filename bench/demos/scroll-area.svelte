<script>
	import { ScrollArea } from '@human-kit/ui/scroll-area';
	import { rows } from './data.js';

	let { tick = 0 } = $props();
</script>

<ScrollArea.Root orientation="both" visibility="always" style="width: 240px">
	<ScrollArea.Viewport aria-label="Orders {tick}" style="height: 120px">
		<div style="width: 400px">
			{#each rows as row (row.id)}
				<div>{row.name} {row.city} {row.amount + tick}</div>
			{/each}
		</div>
	</ScrollArea.Viewport>
	<ScrollArea.Scrollbar orientation="vertical" style="width: 10px">
		<ScrollArea.Thumb />
	</ScrollArea.Scrollbar>
	<ScrollArea.Scrollbar orientation="horizontal" style="height: 10px">
		<ScrollArea.Thumb />
	</ScrollArea.Scrollbar>
	<ScrollArea.Corner />
</ScrollArea.Root>
