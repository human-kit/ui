<!-- The column chooser in the side bar. The side bar loads this file when the panel opens. -->
<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { adoptPanels } from '../filter/panel-styles.js';
	import { apiOf } from '../link.js';
	import Chooser from './chooser.svelte';
	import type { MenuKit } from './index.js';
	import { adoptMenu } from './styles.js';

	let { grid }: { grid: object } = $props();

	const kit = $derived((apiOf(grid)?.menus as unknown as { kit(): MenuKit } | undefined)?.kit());
	// The list reads the columns again after a change of them from anywhere.
	let turn = 0;
	const version = $derived.by(() => {
		const handle = grid as { columns?: unknown; hiddenColumns?: unknown };
		void handle.columns;
		void handle.hiddenColumns;
		return ++turn;
	});
	const styles = (element: HTMLElement) => {
		adoptMenu(element);
		adoptPanels(element);
	};
</script>

{#snippet content()}
	{#if kit}
		<div class="hkg-sb-chooser" use:styles>
			<Chooser {kit} {version} embedded />
		</div>
	{/if}
{/snippet}

{#if kit?.locale()}
	<LocaleProvider locale={kit.locale()}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}

<style>
	:global(:where(.hkg-sb-chooser)) {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	/* The body of the panel scrolls, not the list. */
	.hkg-sb-chooser :global(.hkg-columns) {
		max-height: none;
	}
</style>
