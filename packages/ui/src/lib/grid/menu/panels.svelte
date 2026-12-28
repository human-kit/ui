<!-- The menus of one grid and its column chooser. The module loads this file when the first one opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { Menu } from '../../menu/index.js';
	import { Popover } from '../../popover/index.js';
	import Anchor from './anchor.svelte';
	import Chooser from './chooser.svelte';
	import Items from './items.svelte';
	import type { MenuKit } from './index.js';
	import { adoptPanels } from '../filter/panel-styles.js';
	import type { MenuPanels } from './state.svelte.js';

	let { state: panels, kit }: { state: MenuPanels; kit: MenuKit } = $props();

	// The anchor is in the grid, so the sheet also goes to a shadow root.
	$effect.pre(() => {
		if (panels.open) adoptPanels(panels.open.anchor);
	});
</script>

{#snippet content()}
	{#if panels.open}
		{#key panels.open}
			<!-- The panel reads its own entry once: it still closes after the state has the next one. -->
			{@const open = untrack(() => panels.open!)}
			{#if open.kind === 'menu'}
				<Menu.Root
					open
					triggerRef={open.anchor}
					onOpenChange={(next) => {
						if (!next) kit.close(open);
					}}
				>
					<Anchor point={open.point} />
					<Menu.Content class="hkg-menu" aria-label={open.label}>
						<Items items={open.items} run={kit.run} />
					</Menu.Content>
				</Menu.Root>
			{:else}
				<!-- An own Root: the grid can be in a popover of the app, and this panel must not join it. -->
				<Popover.Root
					open
					triggerRef={open.anchor}
					onOpenChange={(next) => {
						if (!next) kit.close(open);
					}}
				>
					<Popover.Content
						placement="bottom-start"
						class="hkg-panel"
						data-sheet
						aria-label={kit.words().columns.replace('…', '')}
					>
						<Chooser {kit} version={panels.version} />
					</Popover.Content>
				</Popover.Root>
			{/if}
		{/key}
	{/if}
{/snippet}

{#if kit.locale()}
	<LocaleProvider locale={kit.locale()}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}
