<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useMentionContext } from '../root/context.js';

	/**
	 * Mention.Empty - the content while the source gave no item. It shows `data-reason="empty"`
	 * when the query is empty, and `data-reason="no-results"` when no item agrees with the query.
	 */
	type MentionEmptyProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
		/** The content. The snippet gets the query. The default is "No results". */
		children?: Snippet<[string]>;
	};

	let { children, ...restProps }: MentionEmptyProps = $props();

	const ctx = useMentionContext('Mention.Empty');
	const controller = ctx.controller;
	const query = $derived(controller.match?.query ?? '');
	const shown = $derived(controller.status === 'ready' && controller.items.length === 0);
</script>

{#if shown}
	<div data-mention-empty="" data-reason={query === '' ? 'empty' : 'no-results'} {...restProps}>
		{#if children}
			{@render children(query)}
		{:else}
			No results
		{/if}
	</div>
{/if}
