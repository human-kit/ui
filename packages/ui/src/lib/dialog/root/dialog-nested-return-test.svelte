<!-- A dialog over a dialog, and an action in the inner one that closes the two. -->
<script lang="ts">
	import { Dialog } from '../index.js';

	type Props = { closes?: 'inner-first' | 'outer-first' | 'outer' | 'outer-then-inner' };
	let { closes = 'inner-first' }: Props = $props();

	let outer = $state(false);
	let inner = $state(false);

	function close() {
		if (closes === 'inner-first') inner = false;
		outer = false;
		if (closes === 'outer-first') inner = false;
		if (closes === 'outer-then-inner') setTimeout(() => (inner = false), 50);
	}
</script>

<Dialog.Root bind:open={outer}>
	<Dialog.Trigger>Edit</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Content aria-label="Outer">
			<Dialog.Root bind:open={inner}>
				<Dialog.Trigger>Delete</Dialog.Trigger>
				<Dialog.Portal>
					<Dialog.Content aria-label="Inner">
						<button type="button" onclick={close}>Confirm</button>
					</Dialog.Content>
				</Dialog.Portal>
			</Dialog.Root>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<style>
	/* Both panels stay for the time of their exit. */
	:global(.slow [role='dialog'][data-exiting]) {
		opacity: 0;
		transition: opacity 100ms;
	}
</style>
