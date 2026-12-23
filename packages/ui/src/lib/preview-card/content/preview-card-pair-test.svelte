<script lang="ts">
	import { PreviewCard } from '../index.js';

	// Two cards, thus the second one takes the place of the first one.
	let { delay = 0, closeDelay = 0 }: { delay?: number; closeDelay?: number } = $props();
</script>

<div style="padding:120px 16px;color:#111;background:#fff">
	{#each ['Ada', 'Grace'] as name (name)}
		<PreviewCard.Root {delay} {closeDelay}>
			<PreviewCard.Trigger href="#{name}">{name}</PreviewCard.Trigger>
			<PreviewCard.Content class="fade" data-name={name} style="background:#fff;width:80px">
				{name}
			</PreviewCard.Content>
		</PreviewCard.Root>
	{/each}
</div>
