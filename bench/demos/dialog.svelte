<script>
	import { Dialog } from '@human-kit/ui/dialog';

	let { tick = 0 } = $props();
</script>

<Dialog.Root>
	<Dialog.Trigger disabled={tick % 2 === 1}>Open dialog</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Overlay />
		<Dialog.Content>
			<Dialog.Title>Delete project {tick}</Dialog.Title>
			<Dialog.Description>This action cannot be undone.</Dialog.Description>
			<Dialog.Close>Cancel</Dialog.Close>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
