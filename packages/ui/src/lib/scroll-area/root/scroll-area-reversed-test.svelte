<script lang="ts">
	import { ScrollArea } from '../index.js';

	let viewport = $state<HTMLElement | null>(null);
</script>

<ScrollArea.Root {viewport} data-testid="root" style="width: 200px">
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		bind:this={viewport}
		role="region"
		tabindex="0"
		aria-label="Chat"
		data-testid="viewport"
		style="display: flex; flex-direction: column-reverse; height: 200px; overflow: auto"
	>
		<div style="flex: none; height: 800px">Messages</div>
	</div>
	<ScrollArea.Scrollbar data-testid="bar-y" style="width: 10px">
		<ScrollArea.Thumb data-testid="thumb-y" />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
