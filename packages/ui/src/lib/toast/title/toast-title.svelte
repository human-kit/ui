<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { SVELTE_PROPS, ToastPart } from '../root/toast-part.js';

	const OWN_PROPS = new Set<string | symbol>([...SVELTE_PROPS, 'id', 'data-toast-title']);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useToastContext } from '../root/context.js';
	import type { ToastTitleProps } from '../types.js';

	/**
	 * Toast.Title — the name of the toast.
	 *
	 * It registers its id with the root, which gives it to the toast as `aria-labelledby`. It
	 * renders a `<div>` and not a heading: a toast is not a section of the page, and a heading
	 * in it would break the outline of the page. Without children, it shows the `title` of the
	 * item.
	 */
	const props: ToastTitleProps = $props();

	const ctx = useToastContext('Toast.Title');
	const generatedId = $props.id();
	const id = $derived(props.id ?? generatedId);

	// Without children and without a `title` on the item there is nothing to say: the part
	// renders nothing, and it gives no name. The description then names the toast.
	const hasContent = $derived(Boolean(props.children) || Boolean(ctx.toast.title));

	// The returned unregister runs on destroy, and again whenever the id changes.
	$effect(() => {
		if (!hasContent) return;
		return ctx.registerTitle(id);
	});

	// svelte-ignore state_referenced_locally
	const part = new ToastPart(
		props.valueOf() as Record<string | symbol, unknown>,
		OWN_PROPS,
		{ 'data-toast-title': 'true' },
		() => ({ id, class: props.class }),
		undefined,
		() => props.children ?? text
	);
	const render = browser ? clientTitle : serverDiv;
</script>

{#snippet text()}{ctx.toast.title}{/snippet}

{#snippet clientTitle(part: ToastPart)}
	<div data-toast-title="true">{@render syncedContent(part)}</div>
{/snippet}

{#if hasContent}
	{@render render(part)}
{/if}
