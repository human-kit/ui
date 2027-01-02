<!-- The panels of the filters of one grid. The module loads this file when the first panel opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import Sheet from '../parts/sheet.svelte';
	import Builder from './builder.svelte';
	import ColumnFilter from './column-filter.svelte';
	import type { FilterKit } from './index.js';
	import type { PanelState } from './state.svelte.js';

	let { state: panels, kit }: { state: PanelState; kit: FilterKit } = $props();

	/** The last panel stays until the next one, so that it can leave with its motion. */
	let last = $state.raw<PanelState['open']>(null);
	$effect.pre(() => {
		if (panels.open) last = panels.open;
	});
</script>

{#snippet content()}
	{#if last}
		{#key last}
			<!-- The panel reads its own entry once: it still closes after the state has the next one. -->
			{@const entry = untrack(() => last!)}
			{@const words = kit.words()}
			<Sheet
				open={panels.open === entry}
				anchor={entry.anchor}
				title={entry.kind === 'column' ? words.filterOf(kit.column(entry.id!).name) : words.builder}
				close={words.close}
				done={kit.options().filterApply === 'button' ? words.close : words.done}
				onclose={() => {
					if (panels.open === entry) kit.close();
				}}
				data-grid-filter={entry.kind === 'column' ? entry.id : ''}
				data-wide={entry.kind === 'builder' ? '' : undefined}
			>
				{#if entry.kind === 'column'}
					<ColumnFilter {kit} id={entry.id!} />
				{:else}
					<Builder {kit} />
				{/if}
			</Sheet>
		{/key}
	{/if}
{/snippet}

<!-- The date fields read the locale of the grid from the same place as the other components. -->
{#if kit.locale()}
	<LocaleProvider locale={kit.locale()}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}
