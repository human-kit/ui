<!-- The column chooser in the side bar. The side bar loads this file when the panel opens. -->
<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { apiOf } from '../link.js';
	import Chooser from './chooser.svelte';
	import type { MenuKit } from './index.js';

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
</script>

{#if kit}
	{#if kit.locale()}
		<LocaleProvider locale={kit.locale()}><Chooser {kit} {version} /></LocaleProvider>
	{:else}
		<Chooser {kit} {version} />
	{/if}
{/if}
