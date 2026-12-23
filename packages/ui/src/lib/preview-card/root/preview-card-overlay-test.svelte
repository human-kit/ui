<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import { Drawer } from '../../drawer/index.js';
	import { Menu } from '../../menu/index.js';
	import { Popover } from '../../popover/index.js';
	import { PreviewCard } from '../index.js';

	type Props = { overlay: 'dialog' | 'drawer' | 'menu' | 'popover' | 'native' };

	let { overlay }: Props = $props();

	let link = $state<HTMLAnchorElement | null>(null);
	let native = $state<HTMLDialogElement>();
	let open = $state(false);

	function show(event: MouseEvent) {
		event.preventDefault();
		if (overlay === 'native') native!.showModal();
		else open = true;
	}
</script>

<div style="padding:200px 16px 16px;color:#111;background:#fff">
	<button type="button">Before</button>
	<PreviewCard.Root delay={0}>
		<PreviewCard.Trigger href="#ada" bind:element={link} onclick={show}>Ada</PreviewCard.Trigger>
		<PreviewCard.Content><strong>Ada</strong></PreviewCard.Content>
	</PreviewCard.Root>
</div>

{#if overlay === 'dialog'}
	<Dialog.Root bind:open triggerRef={link}>
		<Dialog.Portal>
			<Dialog.Overlay style="position:fixed;inset:0;background:#0003" />
			<Dialog.Content style="position:fixed;top:0;left:0;background:#fff;color:#111">
				<Dialog.Title>Edit</Dialog.Title>
				<Dialog.Close>Close</Dialog.Close>
				<button type="button" onclick={() => (open = false)}>Save</button>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if overlay === 'menu'}
	<Menu.Root bind:open triggerRef={link}>
		<Menu.Content aria-label="Actions" placement="top" style="background:#fff;color:#111">
			<Menu.Item>Save</Menu.Item>
		</Menu.Content>
	</Menu.Root>
{:else if overlay === 'drawer'}
	<Drawer.Root bind:open triggerRef={link}>
		<Drawer.Portal>
			<Drawer.Content style="position:fixed;bottom:0;left:0;background:#fff;color:#111">
				<Drawer.Title>Edit</Drawer.Title>
				<button type="button" onclick={() => (open = false)}>Save</button>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
{:else if overlay === 'popover'}
	<Popover.Root bind:open triggerRef={link}>
		<Popover.Content aria-label="Edit" placement="top" style="background:#fff;color:#111">
			<button type="button" onclick={() => (open = false)}>Save</button>
		</Popover.Content>
	</Popover.Root>
{:else}
	<dialog bind:this={native} style="margin:0;top:0;left:0">
		<button type="button" onclick={() => native!.close()}>Save</button>
	</dialog>
{/if}
