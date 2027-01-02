<script lang="ts">
	import { Popover } from '../popover/index.js';

	type Props = { onOpenChange?: (open: boolean) => void };

	let { onOpenChange }: Props = $props();
</script>

<!-- The panel goes to the page, and the trigger stays in the shadow root. -->
<Popover.Root {onOpenChange}>
	<Popover.Trigger>Trigger</Popover.Trigger>
	<Popover.Content nonModal aria-label="Panel"><x-pressed></x-pressed></Popover.Content>
</Popover.Root>
