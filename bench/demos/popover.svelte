<script>
	import { Popover } from '@human-kit/ui/popover';

	let { tick = 0 } = $props();
</script>

<Popover.Root>
	<Popover.Trigger disabled={tick % 2 === 1}>Open popover</Popover.Trigger>
	<Popover.Content aria-label="Details {tick}">
		<p>Popover content</p>
		<button type="button">Action</button>
	</Popover.Content>
</Popover.Root>
