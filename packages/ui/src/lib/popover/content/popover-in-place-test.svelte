<script lang="ts">
	import { Popover } from '../index.js';
	import { Drawer } from '../../drawer/index.js';

	// The popover and the drawer share one open state: the drawer is the bottom sheet of the popover.
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
</script>

<Popover.Root bind:open>
	<Popover.Trigger bind:element={trigger}>Filters</Popover.Trigger>
	<Drawer.Root bind:open triggerRef={trigger}>
		<Drawer.Portal>
			<Drawer.Overlay />
			<Drawer.Content style="height: 320px; background: white;">
				<Drawer.Title>Filter the list</Drawer.Title>
				<Popover.Content positioning={false}>
					<label>Name <input /></label>
					<button type="button">Apply</button>
				</Popover.Content>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
</Popover.Root>
