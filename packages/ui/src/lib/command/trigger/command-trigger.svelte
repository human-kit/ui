<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { DialogTrigger } from '../../dialog/index.js';
	import { ariaKeys } from '../keys.js';
	import { useCommand } from '../root/context.js';

	/** Command.Trigger — the button that opens the menu. It tells its shortcut to a screen reader. */
	let { element = $bindable(), ...props }: ComponentProps<typeof DialogTrigger> = $props();

	const command = useCommand('Trigger');
</script>

<DialogTrigger aria-keyshortcuts={ariaKeys(command.hotkey)} {...props} bind:element />
