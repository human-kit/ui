<script lang="ts">
	import { Popover } from '../index.js';

	// A popover that stays open after a press outside it: with the prop, or because its parent
	// refuses the close.
	type Props = { refuses?: boolean };

	let { refuses = false }: Props = $props();
</script>

<Popover.Root onOpenChange={(open, details) => !open && details.cancel()}>
	<Popover.Trigger>Open</Popover.Trigger>
	<Popover.Content aria-label="Filters" shouldCloseOnInteractOutside={refuses}>
		<input aria-label="Name" />
	</Popover.Content>
</Popover.Root>
