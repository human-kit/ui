<script>
	import { OverflowRow } from '@human-kit/ui/overflow-row';
	import { fruits } from './data.js';

	let { tick = 0 } = $props();
	let narrow = $state(false);
</script>

<button type="button" onclick={() => (narrow = !narrow)}>Resize</button>
<div style="width: {narrow ? 140 : 240}px">
	<OverflowRow items={fruits} getKey={(fruit) => fruit.id}>
		{#snippet children({ item })}<span style="padding: 0 4px">{item.label} {tick}</span>{/snippet}
		{#snippet overflow({ count })}<span>+{count}</span>{/snippet}
	</OverflowRow>
</div>
