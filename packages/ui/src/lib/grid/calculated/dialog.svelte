<!-- The dialog of a calculated column. The module loads this file when it first opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import * as Dialog from '../../dialog/index.parts.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import type { PanelProps } from '../columns/panel.svelte.js';
	import { adoptPanels } from '../filter/panel-styles.js';
	import Form from './form.svelte';
	import type { CalculatedKit, CalculatedTarget } from './index.js';

	let { panel, kit, close }: PanelProps<CalculatedTarget, CalculatedKit> = $props();

	$effect.pre(() => {
		if (panel.open) adoptPanels(panel.open.anchor);
	});
</script>

{#snippet content()}
	{#if panel.open}
		{#key panel.open}
			<!-- The panel reads its own entry once: it still closes after the state has the next one. -->
			{@const open = untrack(() => panel.open!)}
			{@const words = kit.words()}
			<Dialog.Root
				open
				onOpenChange={(next) => {
					if (!next) close(open);
				}}
			>
				<Dialog.Portal>
					<Dialog.Overlay class="hkg-overlay" />
					<Dialog.Content class="hkg-panel hkg-modal" dir={kit.rtl() ? 'rtl' : undefined}>
						<Dialog.Title class="hkg-title">
							{open.id ? words.editTitle : words.addTitle}
						</Dialog.Title>
						<Form {kit} target={open} done={() => close(open)} />
					</Dialog.Content>
				</Dialog.Portal>
			</Dialog.Root>
		{/key}
	{/if}
{/snippet}

{#if kit.locale()}
	<LocaleProvider locale={kit.locale()!}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}
