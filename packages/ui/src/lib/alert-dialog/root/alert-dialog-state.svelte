<!-- In a component of its own, to read the context that `Dialog.Root` gives. -->
<script lang="ts">
	import { getDialogContext } from '../../dialog/root/context.js';
	import type { AlertDialogRootProps } from '../types.js';
	import { setAlertDialogContext, type AlertDialogContext } from './context.js';

	let { pending, children }: Pick<AlertDialogRootProps, 'pending' | 'children'> = $props();

	const dialog = getDialogContext()!;

	let running = $state.raw<object | null>(null);
	let error = $state.raw<unknown>(null);
	// An answer that comes after the dialog closed must not close it when it is open again.
	let run = 0;

	function settle(nextError: unknown = null) {
		run++;
		running = null;
		error = nextError;
	}

	const context: AlertDialogContext & { open: () => void } = {
		cancel: null,
		get isOpen() {
			return dialog.isOpen;
		},
		get pending() {
			return !!pending || running !== null;
		},
		get error() {
			return error;
		},
		get running() {
			return running;
		},
		reset: () => settle(),
		open: () => dialog.open(),
		close: () => dialog.close(),
		async run(button, action, event) {
			if (context.pending || !dialog.isOpen) return;
			settle();
			const current = run;
			const stale = () => current !== run || !dialog.isOpen;
			try {
				let result = action?.();
				if (typeof (result as PromiseLike<unknown> | undefined)?.then === 'function') {
					running = button;
					result = await result;
				}
				if (stale()) return;
				if (result !== false) dialog.close('imperative-action', event);
				// While the panel leaves, the button keeps its state: the label does not flash.
				if (dialog.isOpen) settle();
			} catch (reason) {
				if (!stale()) settle(reason);
			}
		}
	};
	setAlertDialogContext(context);

	// Open again while it leaves: the panel was not removed, thus it did not reset the state.
	$effect.pre(() => {
		if (dialog.isOpen) settle();
	});
</script>

{@render children?.(context)}
