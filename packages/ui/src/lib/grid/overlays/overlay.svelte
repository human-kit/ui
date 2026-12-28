<script lang="ts">
	/** The state of a grid without rows: skeleton rows during a load, or an error with a new try. */
	import * as Button from '../../button/index.parts.js';
	import type { OverlayMessages } from './messages.js';

	let {
		loading,
		error,
		retry,
		words,
		rowHeight,
		height,
		columns
	}: {
		loading: boolean;
		error: string;
		retry?: () => void;
		words: OverlayMessages;
		rowHeight: number;
		height: number;
		/** The start and the width of each column that shows. */
		columns: readonly { x: number; w: number }[];
	} = $props();
	const rows = $derived(Math.max(1, Math.floor(height / rowHeight)));
</script>

{#if loading}
	<span class="hkg-sr">{words.loading}</span>
	<div class="hkg-skeleton" aria-hidden="true" style:height="{height}px">
		{#each { length: rows }, row (row)}
			{#each columns as column, i (i)}
				<span
					style:inset-inline-start="{column.x + 8}px"
					style:top="{row * rowHeight + rowHeight / 2 - 5}px"
					style:width="{Math.max(0, (column.w - 16) * (0.45 + ((row * 7 + i * 3) % 5) / 10))}px"
				></span>
			{/each}
		{/each}
	</div>
{:else}
	<div class="hkg-error" role="alert">
		<span>{error || words.error}</span>
		{#if retry}
			<span data-grid-keep>
				<Button.Root class="hkg-retry" onclick={retry}>{words.retry}</Button.Root>
			</span>
		{/if}
	</div>
{/if}

<style>
	.hkg-skeleton {
		position: relative;
		width: 100%;
		overflow: hidden;
	}
	.hkg-skeleton span {
		position: absolute;
		height: 10px;
		border-radius: var(--hkg-radius, 5px);
		background: color-mix(in srgb, CanvasText 11%, transparent);
		animation: hkg-pulse 1.4s ease-in-out infinite;
	}
	@keyframes hkg-pulse {
		50% {
			opacity: 0.4;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hkg-skeleton span {
			animation: none;
		}
	}
	@media (forced-colors: active) {
		.hkg-skeleton span {
			forced-color-adjust: none;
			background: GrayText;
		}
	}
	.hkg-error {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 8px 12px;
		padding: 8px;
		width: 100%;
		box-sizing: border-box;
		white-space: normal;
	}
	:global(:where(.hkg-retry)) {
		min-height: 32px;
		padding: 4px 14px;
		border: 1px solid color-mix(in srgb, CanvasText 30%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		font: inherit;
		cursor: pointer;
	}
</style>
