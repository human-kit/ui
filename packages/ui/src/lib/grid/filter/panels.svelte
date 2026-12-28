<!-- The panels of the filters of one grid. The module loads this file when the first panel opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { Popover } from '../../popover/index.js';
	import Builder from './builder.svelte';
	import ColumnFilter from './column-filter.svelte';
	import type { FilterKit } from './index.js';
	import { adoptPanels } from './panel-styles.js';
	import type { PanelState } from './state.svelte.js';

	let { state: panels, kit }: { state: PanelState; kit: FilterKit } = $props();

	// The anchor is in the grid, so the sheet also goes to a shadow root.
	$effect.pre(() => {
		if (panels.open) adoptPanels(panels.open.anchor);
	});
</script>

<!-- The date fields read the locale of the grid from the same place as the other components. -->
{#if kit.locale()}
	<LocaleProvider locale={kit.locale()}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}

{#snippet content()}
	{#if panels.open}
		{#key panels.open}
			<!-- The panel reads its own entry once: it still closes after the state has the next one. -->
			{@const open = untrack(() => panels.open!)}
			<!-- An own Root: the grid can be in a popover of the app, and this panel must not join it. -->
			<Popover.Root
				open
				triggerRef={open.anchor}
				onOpenChange={(next) => {
					if (!next) kit.close();
				}}
			>
				<Popover.Content
					placement="bottom-start"
					class="hkg-panel"
					data-grid-filter={open.kind === 'column' ? open.id : ''}
					data-wide={open.kind === 'builder' ? '' : undefined}
					aria-label={open.kind === 'column'
						? kit.words().filterOf(kit.column(open.id!).name)
						: kit.words().builder}
				>
					{#if open.kind === 'column'}
						<ColumnFilter {kit} id={open.id!} />
					{:else}
						<Builder {kit} />
					{/if}
				</Popover.Content>
			</Popover.Root>
		{/key}
	{/if}
{/snippet}
