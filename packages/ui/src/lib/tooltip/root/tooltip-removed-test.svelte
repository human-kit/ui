<script lang="ts">
	import { Tooltip } from '../index.js';

	let {
		gone = 'nothing',
		onOpenChange
	}: { gone?: 'nothing' | 'trigger' | 'tooltip'; onOpenChange?: (open: boolean) => void } =
		$props();
</script>

<button>Before</button>
{#if gone !== 'tooltip'}
	<Tooltip.Root delay={0} closeDelay={0} {onOpenChange}>
		{#if gone !== 'trigger'}<Tooltip.Trigger>Bold</Tooltip.Trigger>{/if}
		<Tooltip.Content data-testid="removed-content">Bold text</Tooltip.Content>
	</Tooltip.Root>
{/if}
