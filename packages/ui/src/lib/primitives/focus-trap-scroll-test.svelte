<script lang="ts">
	import { Popover } from '../popover/index.js';
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';

	// A panel with a long text, and the only control at the end of the text.
	type Props = { kind: 'popover' | 'dialog' | 'drawer' };
	let { kind }: Props = $props();
</script>

{#if kind === 'popover'}
	<Popover.Root>
		<Popover.Trigger>Open</Popover.Trigger>
		<Popover.Content class="scroll-panel">
			<div style="height: 1200px">Long text</div>
			<button type="button">Accept</button>
		</Popover.Content>
	</Popover.Root>
{:else if kind === 'dialog'}
	<Dialog.Root>
		<Dialog.Trigger>Open</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Content class="scroll-panel">
				<Dialog.Title>Terms</Dialog.Title>
				<div style="height: 1200px">Long text</div>
				<button type="button">Accept</button>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else}
	<Drawer.Root>
		<Drawer.Trigger>Open</Drawer.Trigger>
		<Drawer.Portal>
			<Drawer.Content class="scroll-panel">
				<Drawer.Title>Terms</Drawer.Title>
				<div style="height: 1200px">Long text</div>
				<button type="button">Accept</button>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
{/if}

<style>
	:global(.scroll-panel) {
		max-height: 150px;
		overflow-y: auto;
		background: white;
	}
</style>
