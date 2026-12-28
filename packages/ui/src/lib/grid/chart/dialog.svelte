<script lang="ts">
	import Icon from '../icon.svelte';
	/** The chart of the grid in a dialog. `grid.chart.open()` shows it. */
	import * as Dialog from '../../dialog/index.parts.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import ChartPanel from './chart-panel.svelte';
	import type { ChartController } from './controller.svelte.js';

	let { controller }: { controller: ChartController } = $props();
</script>

<LocaleProvider locale={controller.locale}>
	<Dialog.Root bind:open={controller.dialog}>
		<Dialog.Portal>
			<Dialog.Overlay class="hkg-gc-overlay" />
			<Dialog.Content class="hkg-gc-dialog" dir={controller.host.geometry.rtl ? 'rtl' : undefined}>
				<div class="hkg-gc-head">
					<Dialog.Title class="hkg-gc-heading">{controller.words.chart}</Dialog.Title>
					<Dialog.Close class="hkg-gc-close" aria-label={controller.words.close}>
						<Icon name="close" />
					</Dialog.Close>
				</div>
				<ChartPanel {controller} height={360} />
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
</LocaleProvider>

<style>
	:global(:where(.hkg-gc-overlay)) {
		position: fixed;
		z-index: 50;
		inset: 0;
		background: rgb(0 0 0 / 0.45);
	}
	:global(:where(.hkg-gc-dialog)) {
		position: fixed;
		z-index: 50;
		top: 50%;
		left: 50%;
		display: flex;
		flex-direction: column;
		gap: 12px;
		box-sizing: border-box;
		width: min(760px, calc(100vw - 24px));
		max-height: calc(100dvh - 24px);
		overflow: auto;
		padding: 16px;
		border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
		border-radius: var(--hkg-radius, 12px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 24px 64px rgb(0 0 0 / 0.3);
		transform: translate(-50%, -50%);
	}
	:global(:where(.hkg-gc-head)) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	:global(:where(.hkg-gc-heading)) {
		margin: 0;
		font-size: 1rem;
		font-weight: 600;
	}
	:global(:where(.hkg-gc-close)) {
		width: 32px;
		height: 32px;
		border: 0;
		border-radius: var(--hkg-radius, 6px);
		background: transparent;
		color: inherit;
		font-size: 1.25rem;
		cursor: pointer;
	}
	:global(:where(.hkg-gc-close:focus-visible)) {
		outline: 2px solid var(--hkg-accent, Highlight);
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-gc-close)) {
			width: var(--hkg-touch, 44px);
			height: var(--hkg-touch, 44px);
		}
	}
</style>
