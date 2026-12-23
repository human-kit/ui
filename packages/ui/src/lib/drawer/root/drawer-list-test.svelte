<script lang="ts">
	import { Drawer } from '../index.js';
	import type { DrawerSide } from './types.js';

	type Props = { side?: DrawerSide; onOpenChange?: (open: boolean) => void };
	let { side = 'bottom', onOpenChange }: Props = $props();
</script>

<!-- A panel whose content is a long list that scrolls inside the panel. -->
<Drawer.Root defaultOpen {side} {onOpenChange}>
	<Drawer.Portal>
		<Drawer.Overlay />
		<Drawer.Content
			data-testid="drawer-content"
			style="height: 300px; width: 300px; background: white; display: flex; flex-direction: column;"
		>
			<Drawer.Title>Rows</Drawer.Title>
			<ul
				data-testid="rows"
				tabindex="0"
				style="margin: 0; padding: 0; flex: 1; min-height: 0; overflow-y: auto;"
			>
				{#each Array.from({ length: 30 }, (_, index) => index) as row (row)}
					<li style="height: 40px;">Row {row}</li>
				{/each}
			</ul>
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
