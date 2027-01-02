<script lang="ts" module>
	export type TwoTriggers = 'dialog' | 'drawer' | 'popover' | 'menu';
</script>

<script lang="ts">
	import { Dialog } from '../index.js';
	import { Drawer } from '../../drawer/index.js';
	import { Menu } from '../../menu/index.js';
	import { Popover } from '../../popover/index.js';

	// Two buttons of the page open the same layer.
	let { kind }: { kind: TwoTriggers } = $props();
</script>

{#snippet gap()}<div style="height: 160px"></div>{/snippet}

{#if kind === 'dialog'}
	<Dialog.Root>
		<Dialog.Trigger>Top</Dialog.Trigger>
		{@render gap()}
		<Dialog.Trigger>Bottom</Dialog.Trigger>
		<Dialog.Portal><Dialog.Content aria-label="Layer">Text</Dialog.Content></Dialog.Portal>
	</Dialog.Root>
{:else if kind === 'drawer'}
	<Drawer.Root>
		<Drawer.Trigger>Top</Drawer.Trigger>
		{@render gap()}
		<Drawer.Trigger>Bottom</Drawer.Trigger>
		<Drawer.Portal><Drawer.Content aria-label="Layer">Text</Drawer.Content></Drawer.Portal>
	</Drawer.Root>
{:else if kind === 'popover'}
	<Popover.Root>
		<Popover.Trigger>Top</Popover.Trigger>
		{@render gap()}
		<Popover.Trigger>Bottom</Popover.Trigger>
		<Popover.Content aria-label="Layer">Text</Popover.Content>
	</Popover.Root>
{:else}
	<Menu.Root>
		<Menu.Trigger>Top</Menu.Trigger>
		{@render gap()}
		<Menu.Trigger>Bottom</Menu.Trigger>
		<Menu.Content aria-label="Layer"><Menu.Item>Item</Menu.Item></Menu.Content>
	</Menu.Root>
{/if}
