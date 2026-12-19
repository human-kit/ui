<script lang="ts" module>
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { serverParagraph } from '../root/server-parts.svelte';
	import { SVELTE_PROPS, ToastPart } from '../root/toast-part.js';

	const OWN_PROPS = new Set<string | symbol>([...SVELTE_PROPS, 'id', 'data-toast-description']);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useToastContext } from '../root/context.js';
	import type { ToastDescriptionProps } from '../types.js';

	/**
	 * Toast.Description — the message of the toast.
	 *
	 * It registers its id with the root, which gives it to the toast as `aria-describedby`.
	 * Without children, it shows the `description` of the item.
	 */
	const props: ToastDescriptionProps = $props();

	const ctx = useToastContext('Toast.Description');
	const generatedId = $props.id();
	const id = $derived(props.id ?? generatedId);

	// Without children and without a `description` on the item there is nothing to say: the
	// part renders nothing, and it describes nothing.
	const hasContent = $derived(Boolean(props.children) || Boolean(ctx.toast.description));

	// The returned unregister runs on destroy, and again whenever the id changes.
	$effect(() => {
		if (!hasContent) return;
		return ctx.registerDescription(id);
	});

	// svelte-ignore state_referenced_locally
	const part = new ToastPart(
		props.valueOf() as Record<string | symbol, unknown>,
		OWN_PROPS,
		{ 'data-toast-description': 'true' },
		() => ({ id, class: props.class }),
		undefined,
		() => props.children ?? text
	);
	const render = browser ? clientDescription : serverParagraph;
</script>

{#snippet text()}{ctx.toast.description}{/snippet}

{#snippet clientDescription(part: ToastPart)}
	<p data-toast-description="true">{@render syncedContent(part)}</p>
{/snippet}

{#if hasContent}
	{@render render(part)}
{/if}
