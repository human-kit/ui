<script lang="ts">
	import { Drawer } from '../index.js';
	import type { DrawerModal } from './types.js';

	// A drawer that stays open after a press outside it: with the prop, or because its parent
	// refuses the close.
	type Props = { refuses?: boolean; modal?: DrawerModal; onPagePress?: () => void };

	let { refuses = false, modal = true, onPagePress }: Props = $props();
	let open = $state(false);
</script>

<button type="button" onclick={() => (open = true)}>Open</button>
<button type="button" style="position: fixed; right: 8px; bottom: 8px" onclick={onPagePress}>
	Page
</button>

<Drawer.Root {open} controlledOpen {modal} side="left" shouldCloseOnInteractOutside={refuses}>
	<Drawer.Portal>
		<Drawer.Content aria-label="Filters"><input aria-label="Name" /></Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
