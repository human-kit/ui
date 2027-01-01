<!-- A dialog that opens the command menu, and a command that opens the dialog. Both go away slowly. -->
<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import CommandTest from './command-test.svelte';

	/** Where the menu is in the app: its effects run before or after those of the dialog. */
	let { before = false }: { before?: boolean } = $props();

	let first = $state(false);
	let menu = $state(false);
</script>

{#snippet palette()}
	<CommandTest
		inDialog
		trigger={false}
		hotkey="Mod+K"
		bind:open={menu}
		items={[{ id: 'first', label: 'Open the first dialog', onAction: () => (first = true) }]}
	/>
{/snippet}

{#if before}{@render palette()}{/if}

<Dialog.Root bind:open={first}>
	<Dialog.Trigger>Start</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Content aria-label="First">
			<button
				type="button"
				onclick={() => {
					first = false;
					menu = true;
				}}
			>
				Search instead
			</button>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

{#if !before}{@render palette()}{/if}

<style>
	:global([role='dialog'][data-exiting]) {
		opacity: 0;
		transition: opacity 150ms;
	}
</style>
