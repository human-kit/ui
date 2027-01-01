<script lang="ts" module>
	import { writeBindable } from '../../primitives/bindable.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { serverButton } from '../root/server-parts.svelte';
	import { ToastButtonPart } from '../root/toast-button.svelte.js';
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useToastContext } from '../root/context.js';
	import type { ToastCloseProps } from '../types.js';

	/**
	 * Toast.Close — a button that closes the toast.
	 *
	 * Put it outside `Toast.Content`, thus the announcement of the toast does not read it. Give
	 * it a name, in its text or in `aria-label`. A swipe never starts on it.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding.
	let { element = $bindable(), ...props }: ToastCloseProps = $props();

	const ctx = useToastContext('Toast.Close');
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const part = new ToastButtonPart(
		own,
		'data-toast-close',
		[],
		() => ctx.close(),
		(node) => writeBindable(own, 'element', node)
	);
	const render = browser ? clientButton : serverButton;
</script>

{#snippet clientButton(part: ToastButtonPart)}
	<button
		type="button"
		data-button-root="true"
		data-toast-close="true"
		data-hk-swipe-ignore=""
		onclick={part.handleEvent}
		onkeydown={part.handleEvent}
		onkeyup={part.handleEvent}
		onpointerdown={part.handleEvent}
		onpointerup={part.handleEvent}
		onpointerover={part.handleEvent}
		onpointerout={part.handleEvent}
		onmousedown={part.handleEvent}
		onmouseup={part.handleEvent}
		onfocusin={part.handleEvent}
		onfocusout={part.handleEvent}
	>
		{@render syncedContent(part)}
	</button>
{/snippet}

{@render render(part)}
