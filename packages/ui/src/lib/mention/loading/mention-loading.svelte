<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useMentionContext } from '../root/context.js';

	/**
	 * Mention.Loading - the content while a function of `items` has not answered the current
	 * query. With `error`, it also shows when the source failed.
	 */
	type MentionLoadingProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
		/** The content. The default is "Loading…". */
		children?: Snippet;
		/** The content when the source failed. Without it, nothing shows for a failure. */
		error?: Snippet;
	};

	let { children, error, ...restProps }: MentionLoadingProps = $props();

	const ctx = useMentionContext('Mention.Loading');
	const controller = ctx.controller;
	const status = $derived(controller.status);
</script>

{#if status === 'loading'}
	<div data-mention-loading="" {...restProps}>
		{#if children}
			{@render children()}
		{:else}
			Loading…
		{/if}
	</div>
{:else if status === 'error' && error}
	<div data-mention-loading="" data-error="" {...restProps}>
		{@render error()}
	</div>
{/if}
