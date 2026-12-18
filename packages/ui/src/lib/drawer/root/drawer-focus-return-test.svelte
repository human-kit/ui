<script lang="ts">
	import { Drawer } from '../index.js';

	// A drawer whose open state is a bound variable, so a test can close it from outside the
	// component.
	let open = $state(false);

	export function closeFromOutside() {
		open = false;
	}
</script>

<Drawer.Root bind:open>
	<Drawer.Trigger>Open Drawer</Drawer.Trigger>
	<Drawer.Portal>
		<Drawer.Overlay />
		<Drawer.Content style="height: 200px; width: 200px; background: white;">
			<Drawer.Title>Drawer Title</Drawer.Title>
			<button type="button" onclick={() => (open = false)}>Set open false</button>
			<Drawer.Close>Dismiss</Drawer.Close>
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
