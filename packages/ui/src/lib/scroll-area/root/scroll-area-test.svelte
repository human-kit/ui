<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { ScrollArea } from '../index.js';

	type Props = Omit<ComponentProps<typeof ScrollArea.Root>, 'children' | 'viewport'> & {
		/** The size of the content, in pixels. The viewport is 200 by 100. */
		height?: number;
		width?: number;
		viewportHeight?: number;
		viewportProps?: Omit<ComponentProps<typeof ScrollArea.Viewport>, 'children'>;
		barStyle?: string;
		barProps?: Omit<ComponentProps<typeof ScrollArea.Scrollbar>, 'children' | 'style'>;
		/** Other content for the vertical scrollbar, in the place of its thumb. */
		barContent?: Snippet;
		dir?: 'ltr' | 'rtl';
		corner?: boolean;
		bars?: boolean;
		mounted?: boolean;
		content?: Snippet;
		viewportElement?: HTMLDivElement | null;
	};

	let {
		height = 500,
		width = 100,
		viewportHeight = 100,
		viewportProps = { 'aria-label': 'Content' },
		barStyle = '',
		barProps = {},
		barContent,
		dir,
		corner = true,
		bars = true,
		mounted = true,
		content,
		orientation,
		viewportElement = $bindable(),
		...rootProps
	}: Props = $props();

	const vertical = $derived(orientation !== 'horizontal');
	const horizontal = $derived(orientation === 'horizontal' || orientation === 'both');
</script>

{#snippet thumbY()}
	<ScrollArea.Thumb data-testid="thumb-y" />
{/snippet}

{#if mounted}
	<div {dir} style="width: 200px">
		<ScrollArea.Root {...rootProps} {orientation} data-testid="root">
			<ScrollArea.Viewport
				data-testid="viewport"
				style="height: {viewportHeight}px"
				{...viewportProps}
				bind:element={viewportElement}
			>
				{#if content}
					{@render content()}
				{:else}
					<div style="height: {height}px; width: {width}px" data-testid="content">Text</div>
				{/if}
			</ScrollArea.Viewport>
			{#if bars && vertical}
				<ScrollArea.Scrollbar
					orientation={orientation === 'both' ? 'vertical' : undefined}
					data-testid="bar-y"
					style="width: 10px; {barStyle}"
					{...barProps}
					children={barContent ?? thumbY}
				/>
			{/if}
			{#if bars && horizontal}
				<ScrollArea.Scrollbar
					orientation="horizontal"
					data-testid="bar-x"
					style="height: 10px; {barStyle}"
					{...barProps}
				>
					<ScrollArea.Thumb data-testid="thumb-x" />
				</ScrollArea.Scrollbar>
			{/if}
			{#if corner}
				<ScrollArea.Corner data-testid="corner" />
			{/if}
		</ScrollArea.Root>
	</div>
{/if}
