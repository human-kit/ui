<script lang="ts">
	import { Drawer } from '../index.js';

	// A drawer whose open state is a bound variable, so a test can close it from outside the
	// component.
	let open = $state(false);

	let { tall = false }: { tall?: boolean } = $props();

	export function closeFromOutside() {
		open = false;
	}

	/** As a shortcut of the app does. */
	export function openFromCode() {
		open = true;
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
{#if tall}<div style="height: 5000px"></div>{/if}
