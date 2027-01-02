<script>
	import { AlertDialog } from '@human-kit/ui/alert-dialog';

	let { tick = 0 } = $props();
</script>

<AlertDialog.Root>
	<AlertDialog.Trigger disabled={tick % 2 === 1}>Delete project</AlertDialog.Trigger>
	<AlertDialog.Portal>
		<AlertDialog.Overlay />
		<AlertDialog.Content>
			<AlertDialog.Title>Delete the project {tick}?</AlertDialog.Title>
			<AlertDialog.Description>You cannot undo it.</AlertDialog.Description>
			<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
			<AlertDialog.Action>Delete</AlertDialog.Action>
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>
