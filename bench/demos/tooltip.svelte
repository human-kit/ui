<script>
	import { Tooltip } from '@human-kit/ui/tooltip';

	let { tick = 0 } = $props();
</script>

<Tooltip.Root delay={0}>
	<Tooltip.Trigger disabled={tick % 2 === 1}>Save {tick}</Tooltip.Trigger>
	<Tooltip.Content>Save changes</Tooltip.Content>
</Tooltip.Root>
