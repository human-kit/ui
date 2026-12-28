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

<style>
	:global(:where(.hkg-tip)) {
		max-width: min(320px, 90vw);
		padding: 6px 10px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 6px 16px rgb(0 0 0 / 0.2);
		font-size: 0.875em;
		white-space: pre-line;
		overflow-wrap: anywhere;
		z-index: 2147483646;
	}
</style>
