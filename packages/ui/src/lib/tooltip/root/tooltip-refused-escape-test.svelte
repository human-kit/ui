<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import { Tooltip } from '../index.js';

	// A tooltip that stays open, such as a hint for a first visit: its parent refuses each close.
	type Props = { controlled?: boolean };

	let { controlled = false }: Props = $props();
</script>

<Dialog.Root>
	<Dialog.Trigger>Open</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Content aria-label="Settings">
			{#if controlled}
				<Tooltip.Root open controlledOpen>
					<Tooltip.Trigger>Theme</Tooltip.Trigger>
					<Tooltip.Content>New</Tooltip.Content>
				</Tooltip.Root>
			{:else}
				<Tooltip.Root defaultOpen onOpenChange={(open, details) => !open && details.cancel()}>
					<Tooltip.Trigger>Theme</Tooltip.Trigger>
					<Tooltip.Content>New</Tooltip.Content>
				</Tooltip.Root>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
