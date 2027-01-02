<script lang="ts">
	import { Menu } from '../index.js';

	type Props = { onOpenChange?: (menu: 'folder' | 'file', open: boolean) => void };

	let { onOpenChange }: Props = $props();
</script>

<Menu.Root onOpenChange={(open) => onOpenChange?.('folder', open)}>
	<Menu.ContextTrigger style="padding: 48px" data-testid="folder">
		<Menu.Root onOpenChange={(open) => onOpenChange?.('file', open)}>
			<Menu.ContextTrigger style="padding: 16px" data-testid="file" longPressDelay={60}>
				notes.txt
			</Menu.ContextTrigger>
			<Menu.Content aria-label="File"><Menu.Item>Rename</Menu.Item></Menu.Content>
		</Menu.Root>
	</Menu.ContextTrigger>
	<Menu.Content aria-label="Folder"><Menu.Item>New file</Menu.Item></Menu.Content>
</Menu.Root>
