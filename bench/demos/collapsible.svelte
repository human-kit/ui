<script>
	import { Collapsible } from '@human-kit/ui/collapsible';

	let { tick = 0 } = $props();
</script>

<Collapsible.Root disabled={tick % 2 === 1}>
	<Collapsible.Trigger>Recovery keys {tick}</Collapsible.Trigger>
	<Collapsible.Panel>Recovery keys content</Collapsible.Panel>
</Collapsible.Root>
