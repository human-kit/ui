<script lang="ts">
	import { DialogRoot } from '../../dialog/index.js';
	import type { AlertDialogRootProps } from '../types.js';
	import AlertDialogState from './alert-dialog-state.svelte';

	let {
		open = $bindable(),
		triggerRef = $bindable(),
		pending = false,
		children,
		...props
	}: AlertDialogRootProps = $props();
</script>

<DialogRoot {...props} bind:open bind:triggerRef>
	<AlertDialogState {pending} {children} />
</DialogRoot>
