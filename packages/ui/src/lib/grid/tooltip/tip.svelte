<script lang="ts">
	/** The one tooltip of a grid. The module gives it the cell and the text. */
	import * as Tooltip from '../../tooltip/index.parts.js';
	import type { Snippet } from 'svelte';

	let anchor = $state.raw<HTMLElement | null>(null);
	let text = $state('');
	let context = $state.raw<unknown>(undefined);
	let { content }: { content: () => Snippet<[never]> | undefined } = $props();

	export function show(cell: HTMLElement, words: string, data?: unknown) {
		anchor = cell;
		text = words;
		context = data;
	}
	export function hide() {
		anchor = null;
	}
</script>

{#if anchor}
	{#key anchor}
		<Tooltip.Root open controlledOpen triggerRef={anchor} onOpenChange={(open) => !open && hide()}>
			<Tooltip.Content class="hkg-tip">
				{@const snippet = context === undefined ? undefined : content()}
				{#if snippet}{@render snippet(context as never)}{:else}{text}{/if}
			</Tooltip.Content>
		</Tooltip.Root>
	{/key}
{/if}
