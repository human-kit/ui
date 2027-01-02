<script lang="ts">
	import { Drawer } from '../index.js';

	let modal = $state(true);
</script>

<Drawer.Root {modal} side="left">
	<Drawer.Trigger>Open</Drawer.Trigger>
	<Drawer.Portal>
		<Drawer.Content aria-label="Panel">
			<button type="button" onclick={() => (modal = !modal)}>{modal ? 'Pin' : 'Unpin'}</button>
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
