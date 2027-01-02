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
	<div class="hkg-panel hkg-export" role="group" aria-label={label}>
		<span class="hkg-export-text">{label}</span>
		<ProgressBar {value} {label} />
		<Button.Root class="hkg-btn" onclick={oncancel}>{cancel}</Button.Root>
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
		align-items: center;
		gap: 0.5rem 0.75rem;
	}
	:where(.hkg-export-text) {
		grid-column: 1 / -1;
	}
</style>
