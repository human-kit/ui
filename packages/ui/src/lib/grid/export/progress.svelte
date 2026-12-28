<!-- The progress of a long export, with a button to cancel it. -->
<script lang="ts">
	import * as Button from '../../button/index.parts.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import ProgressBar from '../overlays/progress-bar.svelte';

	let {
		label,
		cancel,
		oncancel,
		locale
	}: { label: string; cancel: string; oncancel: () => void; locale?: string } = $props();

	/** `null` until the work reports how far it is. */
	let value = $state<number | null>(null);
	/** From 0 to 1. */
	export function set(next: number) {
		value = next || null;
	}
</script>

{#snippet content()}
	<div class="hkg-export" role="group" aria-label={label}>
		<span class="hkg-export-text">{label}</span>
		<ProgressBar {value} {label} />
		<Button.Root class="hkg-export-cancel" onclick={oncancel}>{cancel}</Button.Root>
	</div>
{/snippet}

<!-- The bar gives its percentage in the locale of the grid. -->
{#if locale}
	<LocaleProvider {locale}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}

<style>
	:where(.hkg-export) {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 6px 12px;
		align-items: center;
		width: min(280px, calc(100vw - 32px));
		padding: 12px;
		border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: var(--hkg-bg, Canvas);
		color: CanvasText;
		box-shadow: 0 6px 24px rgb(0 0 0 / 18%);
		font:
			13px/1.4 system-ui,
			sans-serif;
		text-align: start;
	}
	:where(.hkg-export-text) {
		grid-column: 1 / -1;
	}
	:global(:where(.hkg-export-cancel)) {
		min-height: 28px;
		padding: 2px 10px;
		border: 1px solid color-mix(in srgb, CanvasText 24%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	:global(:where(.hkg-export-cancel:hover)) {
		background: color-mix(in srgb, CanvasText 8%, transparent);
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-export-cancel)) {
			min-height: 40px;
			padding: 4px 16px;
		}
	}
</style>
