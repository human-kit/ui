<script lang="ts">
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import { Menu } from '../menu/index.js';
	import { Popover } from '../popover/index.js';
	import { Tooltip } from '../tooltip/index.js';

	// One surface at a time. The style sheet of the test gives the motion.
	let {
		surface,
		open = false
	}: { surface: 'dialog' | 'drawer' | 'menu' | 'popover' | 'tooltip'; open?: boolean } = $props();

	let isOpen = $state((() => open)());
</script>

<button type="button" data-testid="toggle" onclick={() => (isOpen = !isOpen)}>Toggle</button>

{#snippet text()}
	<span data-testid="child">Text</span>
{/snippet}

{#if surface === 'dialog'}
	<Dialog.Root bind:open={isOpen}>
		<Dialog.Portal>
			<Dialog.Overlay data-testid="overlay" />
			<Dialog.Content data-testid="panel" aria-label="Panel">{@render text()}</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if surface === 'drawer'}
	<Drawer.Root bind:open={isOpen}>
		<Drawer.Portal>
			<Drawer.Overlay data-testid="overlay" />
			<Drawer.Content data-testid="panel" aria-label="Panel">{@render text()}</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
{:else if surface === 'menu'}
	<Menu.Root bind:open={isOpen}>
		<Menu.Trigger>Menu</Menu.Trigger>
		<Menu.Overlay data-testid="overlay" />
		<Menu.Content data-testid="panel">{@render text()}</Menu.Content>
	</Menu.Root>
{:else if surface === 'popover'}
	<Popover.Root bind:open={isOpen}>
		<Popover.Trigger>Popover</Popover.Trigger>
		<Popover.Overlay data-testid="overlay" />
		<Popover.Content data-testid="panel" aria-label="Panel">{@render text()}</Popover.Content>
	</Popover.Root>
{:else}
	<Tooltip.Root bind:open={isOpen}>
		<Tooltip.Trigger>Tooltip</Tooltip.Trigger>
		<Tooltip.Content data-testid="panel">{@render text()}</Tooltip.Content>
	</Tooltip.Root>
{/if}
