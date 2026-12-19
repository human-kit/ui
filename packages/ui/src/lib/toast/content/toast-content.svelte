<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { SVELTE_PROPS, ToastPart } from '../root/toast-part.js';

	const OWN_PROPS = new Set<string | symbol>([
		...SVELTE_PROPS,
		'data-toast-content',
		'data-type',
		'data-priority'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useToastContext } from '../root/context.js';
	import type { ToastContentProps } from '../types.js';

	/**
	 * Toast.Content — the message: the title and the description.
	 *
	 * Keep the buttons out of it. The message is what the viewport announces, and the buttons
	 * are what the user presses after it.
	 */
	const props: ToastContentProps = $props();

	const ctx = useToastContext('Toast.Content');
	// svelte-ignore state_referenced_locally
	const part = new ToastPart(
		props.valueOf() as Record<string | symbol, unknown>,
		OWN_PROPS,
		{ 'data-toast-content': 'true' },
		() => ({
			class: props.class,
			'data-type': ctx.toast.type,
			'data-priority': ctx.toast.priority
		})
	);
	const render = browser ? clientContent : serverDiv;
</script>

{#snippet clientContent(part: ToastPart)}
	<div data-toast-content="true">{@render syncedContent(part)}</div>
{/snippet}

{@render render(part)}
