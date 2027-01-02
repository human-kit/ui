<script lang="ts" module>
	import { writeBindable } from '../../primitives/bindable.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { serverButton } from '../root/server-parts.svelte';
	import { ToastButtonPart } from '../root/toast-button.svelte.js';
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useToastContext } from '../root/context.js';
	import type { ToastActionProps } from '../types.js';

	/**
	 * Toast.Action — a button that does the one thing the toast offers, such as `Undo`.
	 *
	 * The press closes the toast, because the offer is taken. `keepOpen` holds it for an action
	 * that changes the toast instead. A swipe never starts on it.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding.
	let { element = $bindable(), ...props }: ToastActionProps = $props();

	const ctx = useToastContext('Toast.Action');
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const part = new ToastButtonPart(
		own,
		'data-toast-action',
		['keepOpen'],
		() => own.keepOpen || ctx.close(),
		(node) => writeBindable(own, 'element', node)
	);
	const render = browser ? clientButton : serverButton;
</script>

{#snippet clientButton(part: ToastButtonPart)}
	<button
		type="button"
		data-button-root="true"
		data-toast-action="true"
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
