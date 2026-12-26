<script lang="ts">
	import { Dialog } from '../dialog/index.js';
</script>

<Dialog.Root>
	<Dialog.Trigger>Open</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Content>
			<Dialog.Title>Go to</Dialog.Title>
			<a href="#first" tabindex="-1">First</a>
			<input aria-label="Search" />
			<a href="#last" tabindex="-1">Last</a>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
