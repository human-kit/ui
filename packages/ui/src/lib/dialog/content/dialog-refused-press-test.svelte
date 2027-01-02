<script lang="ts">
	import { Dialog } from '../index.js';

	// The parent keeps the dialog open.
	let open = $state(false);
</script>

<button type="button" onclick={() => (open = true)}>Open</button>

<Dialog.Root {open} controlledOpen>
	<Dialog.Portal>
		<Dialog.Overlay />
		<Dialog.Content aria-label="Draft"><input aria-label="Name" /></Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
