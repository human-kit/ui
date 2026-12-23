<script lang="ts">
	import { Dialog } from '../index.js';
	import { Drawer } from '../../drawer/index.js';

	// A dialog in a drawer, or a drawer in a dialog.
	let { outer }: { outer: 'dialog' | 'drawer' } = $props();

	let dialogOpen = $state(false);
	let drawerOpen = $state(false);
</script>

{#snippet dialog(inside: boolean)}
	<Dialog.Root bind:open={dialogOpen}>
		<Dialog.Trigger data-testid="dialog-trigger">Dialog</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay data-testid="dialog-overlay" />
			<Dialog.Content aria-label="Dialog">
				{#if !inside}{@render drawer(true)}{/if}
				<button data-testid="dialog-close" onclick={() => (dialogOpen = false)}>Close</button>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{/snippet}

{#snippet drawer(inside: boolean)}
	<Drawer.Root bind:open={drawerOpen}>
		<Drawer.Trigger data-testid="drawer-trigger">Drawer</Drawer.Trigger>
		<Drawer.Portal>
			<Drawer.Overlay data-testid="drawer-overlay" />
			<Drawer.Content aria-label="Drawer">
				{#if !inside}{@render dialog(true)}{/if}
				<button data-testid="drawer-close" onclick={() => (drawerOpen = false)}>Close</button>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
{/snippet}

{#if outer === 'dialog'}{@render dialog(false)}{:else}{@render drawer(false)}{/if}
