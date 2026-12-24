<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { getAlertDialogContext } from '../root/context.js';
	import type { AlertDialogActionProps } from '../types.js';

	let {
		element = $bindable(),
		disabled,
		onAction,
		onclick,
		...props
	}: AlertDialogActionProps = $props();

	const context = getAlertDialogContext('Action');
	const self = {};
	// The action that runs, or each of them when the consumer holds the pending state.
	const pending = $derived(context.pending && (context.running ?? self) === self);
	const blocked = $derived(context.pending && !pending);
</script>

<ButtonRoot
	{...props}
	bind:element
	data-alert-dialog-action=""
	{pending}
	disabled={disabled || blocked}
	focusableWhenDisabled={props.focusableWhenDisabled || blocked}
	onclick={(event) => {
		onclick?.(event);
		// A submit button belongs to its form: your code closes the dialog when the answer comes.
		if (!event.defaultPrevented && props.type !== 'submit') context.run(self, onAction, event);
	}}
/>
