<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DialogRoot } from '../../dialog/index.js';
	import { useCommand } from '../root/context.js';

	/**
	 * Command.Dialog — puts the menu in a dialog, which `hotkey` or a `Command.Trigger` opens. It
	 * renders no element. In it go the trigger and the portal.
	 */
	let { children }: { children?: Snippet } = $props();

	const { state: menu } = useCommand('Dialog');
	menu.connectDialog();

	// Dialog.Trigger gives its element here. The focus goes back to where it was: to the trigger
	// only when the trigger opened the menu.
	const getTrigger = () => (menu.origin?.isConnected ? menu.origin : menu.trigger);
	const setTrigger = (element: HTMLElement | null) => (menu.trigger = element);
</script>

<DialogRoot
	open={menu.isOpen}
	controlledOpen
	onOpenChange={(open) => menu.setOpen(open)}
	bind:triggerRef={getTrigger, setTrigger}
>
	{@render children?.()}
</DialogRoot>
