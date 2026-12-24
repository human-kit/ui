<script lang="ts">
	import { untrack } from 'svelte';
	import { DialogContent } from '../../dialog/index.js';
	import { getDialogContext } from '../../dialog/root/context.js';
	import { dev } from '../../internal/environment.js';
	import { focusWithModality, getInteractionModality } from '../../primitives/input-modality.js';
	import { getAlertDialogContext } from '../root/context.js';
	import type { AlertDialogContentProps } from '../types.js';

	let {
		initialFocus,
		shouldCloseOnEscape = true,
		shouldCloseOnInteractOutside = false,
		...props
	}: AlertDialogContentProps = $props();

	const context = getAlertDialogContext('Content');
	const dialog = getDialogContext()!;

	$effect(() => {
		if (!dialog.isOpen) return;
		untrack(() => {
			// After this update, in which the portal moves the panel, and before the frame in which its
			// focus trap looks for a place: the trap leaves a focus that is in the panel where it is.
			queueMicrotask(() => {
				const target = initialFocus ?? context.cancel;
				if (target && dialog.isOpen)
					focusWithModality(target, getInteractionModality(), { preventScroll: true });
			});
			if (!dev) return;
			if (!dialog.labelledBy && !props['aria-label'] && !props['aria-labelledby'])
				console.warn('AlertDialog.Content: add an AlertDialog.Title.');
			if (!dialog.describedBy && !props['aria-describedby'])
				console.warn('AlertDialog.Content: add an AlertDialog.Description.');
		});
	});
	$effect(() => context.reset);
</script>

<DialogContent
	{...props}
	role="alertdialog"
	data-pending={context.pending || undefined}
	shouldCloseOnEscape={shouldCloseOnEscape && !context.pending}
	shouldCloseOnInteractOutside={shouldCloseOnInteractOutside && !context.pending}
/>
