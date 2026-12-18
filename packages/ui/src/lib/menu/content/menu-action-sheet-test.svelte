<script lang="ts">
	import { Menu } from '../index.js';
	import { Drawer } from '../../drawer/index.js';

	type Props = { onAction?: (value: string) => void };
	let { onAction }: Props = $props();

	// The menu and the drawer share one open state: the drawer is the sheet of the menu.
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
</script>

<Menu.Root bind:open>
	<Menu.Trigger bind:element={trigger}>Actions</Menu.Trigger>
	<Drawer.Root bind:open triggerRef={trigger}>
		<Drawer.Portal>
			<Drawer.Overlay data-testid="sheet-overlay" />
			<Drawer.Content style="height: 320px; background: white;">
				<Drawer.Title>Photo actions</Drawer.Title>
				<!-- Before the menu: the first control of the drawer, where its trap would put the focus. -->
				<button type="button">Help</button>
				<Menu.Content positioning={false}>
					<Menu.Item value="share" onAction={() => onAction?.('share')}>Share</Menu.Item>
					<Menu.Item value="copy" onAction={() => onAction?.('copy')}>Copy link</Menu.Item>
					<Menu.SubmenuRoot>
						<Menu.SubmenuTrigger value="move">Move to</Menu.SubmenuTrigger>
						<Menu.Content>
							<Menu.Item value="archive" onAction={() => onAction?.('archive')}>Archive</Menu.Item>
						</Menu.Content>
					</Menu.SubmenuRoot>
					<Menu.Item value="delete" onAction={() => onAction?.('delete')}>Delete</Menu.Item>
				</Menu.Content>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
</Menu.Root>
