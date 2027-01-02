<script>
	import { Drawer } from '@human-kit/ui/drawer';

	let { tick = 0 } = $props();
</script>

<Drawer.Root>
	<Drawer.Trigger disabled={tick % 2 === 1}>Open drawer</Drawer.Trigger>
	<Drawer.Portal>
		<Drawer.Overlay />
		<Drawer.Content>
			<Drawer.Body>
				<Drawer.Title>Share this page {tick}</Drawer.Title>
				<Drawer.Description>Anyone with the link can view it.</Drawer.Description>
				<Drawer.Close>Close</Drawer.Close>
			</Drawer.Body>
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
