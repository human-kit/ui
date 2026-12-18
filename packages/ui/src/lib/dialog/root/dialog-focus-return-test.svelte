<script lang="ts">
	import { Dialog } from '../index.js';

	// A dialog whose open state is a bound variable, so a test can close it from outside the
	// component: a button in the panel and a timer that write `open = false`.
	let open = $state(false);

	export function closeFromOutside() {
		open = false;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger>Open Dialog</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Overlay />
		<Dialog.Content>
			<Dialog.Title>Dialog Title</Dialog.Title>
			<button type="button" onclick={() => (open = false)}>Set open false</button>
			<Dialog.Close>Dismiss</Dialog.Close>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<button type="button">Elsewhere</button>
<p data-testid="outside-text">Outside text</p>
