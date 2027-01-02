<script lang="ts">
	import { Popover } from '../index.js';

	// The parent holds the open state. It ignores each close, and closes the panel itself.
	let open = $state(false);
	let triggerRef = $state<HTMLElement | null>(null);

	export function close() {
		open = false;
	}
</script>

<button type="button" bind:this={triggerRef} onclick={() => (open = true)}>Open</button>

<Popover.Content {open} {triggerRef} nonModal shouldCloseOnBlur={false} aria-label="Filters">
	<input aria-label="Name" />
</Popover.Content>
