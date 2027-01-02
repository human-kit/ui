<!-- The menus of one grid and its column chooser. The module loads this file when the first one opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { Menu } from '../../menu/index.js';
	import { phone } from '../parts/phone.js';
	import Sheet from '../parts/sheet.svelte';
	import Anchor from './anchor.svelte';
	import Chooser from './chooser.svelte';
	import Items from './items.svelte';
	import type { MenuKit } from './index.js';
	import MenuSheet from './sheet.svelte';
	import type { MenuPanels } from './state.svelte.js';

	let { state: panels, kit }: { state: MenuPanels; kit: MenuKit } = $props();

	/** The last panel stays until the next one, so that it can leave with its motion. */
	let last = $state.raw<MenuPanels['open']>(null);
	$effect.pre(() => {
		if (panels.open) last = panels.open;
	});
</script>

{#snippet content()}
	{#if last}
		{#key last}
			<!-- The panel reads its own entry once: it still closes after the state has the next one. -->
			{@const entry = untrack(() => last!)}
			{@const open = panels.open === entry}
			{@const words = kit.words()}
			{@const onclose = () => kit.close(entry)}
			{#if entry.kind === 'columns'}
				<Sheet
					{open}
					anchor={entry.anchor}
					title={words.columns.replace('…', '')}
					close={words.close}
					done={words.done}
					{onclose}
				>
					<Chooser {kit} version={panels.version} />
				</Sheet>
			{:else if phone()}
				<MenuSheet
					{open}
					anchor={entry.anchor}
					label={entry.label}
					items={entry.items}
					{words}
					run={kit.run}
					{onclose}
				/>
			{:else}
				<Menu.Root
					{open}
					triggerRef={entry.anchor}
					onOpenChange={(next) => {
						if (!next) onclose();
					}}
				>
					<Anchor point={entry.point} />
					<Menu.Content class="hkg-menu" aria-label={entry.label}>
						<Items items={entry.items} run={kit.run} />
					</Menu.Content>
				</Menu.Root>
			{/if}
		{/key}
	{/if}
{/snippet}

{#if kit.locale()}
	<LocaleProvider locale={kit.locale()}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}
