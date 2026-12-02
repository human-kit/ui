<script lang="ts">
	import { Tooltip } from '../index.js';

	let { triggerRef = null }: { triggerRef?: HTMLElement | null } = $props();
</script>

{#if triggerRef}
	<Tooltip.Root {triggerRef} delay={0} closeDelay={0}>
		<Tooltip.Content data-testid="shadow-content">In a shadow root</Tooltip.Content>
	</Tooltip.Root>
{/if}

<Tooltip.Root delay={0} closeDelay={0}>
	<Tooltip.Trigger aria-label="Bold"><span data-testid="icon">B</span></Tooltip.Trigger>
	<Tooltip.Content data-testid="icon-content">Bold</Tooltip.Content>
</Tooltip.Root>
