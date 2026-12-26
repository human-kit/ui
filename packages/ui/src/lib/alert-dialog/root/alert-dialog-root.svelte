<script lang="ts">
	import { DialogRoot } from '../../dialog/index.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import type { AlertDialogRootProps } from '../types.js';
	import AlertDialogState from './alert-dialog-state.svelte';

	let {
		open: openProp = $bindable(),
		triggerRef = $bindable(),
		pending = false,
		children,
		...props
	}: AlertDialogRootProps = $props();

	const open = keptProp(
		() => [props.valueOf(), props],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);
</script>

<DialogRoot {...props} bind:open={() => open.value, (next) => (open.value = next)} bind:triggerRef>
	<AlertDialogState {pending} {children} />
</DialogRoot>
