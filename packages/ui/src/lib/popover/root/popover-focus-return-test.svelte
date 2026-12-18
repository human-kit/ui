<script lang="ts">
	import { Popover } from '../index.js';

	type Props = { nonModal?: boolean };
	let { nonModal = false }: Props = $props();

	// A popover whose open state is a bound variable, so a test can close it from outside the
	// component.
	let open = $state(false);

	export function closeFromOutside() {
		open = false;
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>Open Popover</Popover.Trigger>
	<Popover.Content {nonModal} shouldCloseOnBlur={false}>
		<button type="button" onclick={() => (open = false)}>Set open false</button>
		<button type="button">Other</button>
	</Popover.Content>
</Popover.Root>

<input aria-label="Outside field" />
