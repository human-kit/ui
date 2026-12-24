<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { getAlertDialogContext } from '../root/context.js';
	import type { AlertDialogCancelProps } from '../types.js';

	let { element = $bindable(), disabled, onclick, ...props }: AlertDialogCancelProps = $props();

	const context = getAlertDialogContext('Cancel');
</script>

<ButtonRoot
	{...props}
	bind:element={
		() => element,
		(node) => {
			element = node;
			context.cancel = node ?? null;
		}
	}
	data-alert-dialog-cancel=""
	disabled={disabled || context.pending}
	focusableWhenDisabled={props.focusableWhenDisabled || context.pending}
	onclick={(event) => {
		onclick?.(event);
		if (!event.defaultPrevented) context.close();
	}}
/>
