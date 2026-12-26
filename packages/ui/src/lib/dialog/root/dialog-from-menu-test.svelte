<script lang="ts">
	import { Dialog } from '../index.js';
	import { Menu } from '../../menu/index.js';

	// The dialog has no trigger of its own: a menu item opens it. The "mode" prop picks how.
	type Props = { mode?: 'bound-open' | 'trigger-in-item' };
	let { mode = 'bound-open' }: Props = $props();

	let open = $state(false);
</script>

{#if mode === 'bound-open'}
	<Menu.Root>
		<Menu.Trigger>Actions</Menu.Trigger>
		<Menu.Content>
			<Menu.Item value="edit" onAction={() => (open = true)}>Edit</Menu.Item>
			<Menu.Item value="copy">Copy</Menu.Item>
		</Menu.Content>
	</Menu.Root>
	<Dialog.Root bind:open>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content>
				<Dialog.Title>Edit item</Dialog.Title>
				<Dialog.Close>Dismiss</Dialog.Close>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else}
	<Dialog.Root bind:open>
		<Menu.Root>
			<Menu.Trigger>Actions</Menu.Trigger>
			<Menu.Content>
				<Menu.Item value="edit" onAction={() => (open = true)}>
					<Dialog.Trigger>Edit</Dialog.Trigger>
				</Menu.Item>
			</Menu.Content>
		</Menu.Root>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content>
				<Dialog.Title>Edit item</Dialog.Title>
				<Dialog.Close>Dismiss</Dialog.Close>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{/if}
