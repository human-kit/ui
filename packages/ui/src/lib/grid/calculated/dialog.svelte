<!-- The dialog of a calculated column. The module loads this file when it first opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import type { PanelProps } from '../columns/panel.svelte.js';
	import Modal from '../parts/modal.svelte';
	import Form from './form.svelte';
	import type { CalculatedKit, CalculatedTarget } from './index.js';

	let { panel, kit, close }: PanelProps<CalculatedTarget, CalculatedKit> = $props();

	/** The last dialog stays until the next one, so that it can leave with its motion. */
	let last = $state.raw<CalculatedTarget | null>(null);
	$effect.pre(() => {
		if (panel.open) last = panel.open;
	});
</script>

{#snippet content()}
	{#if last}
		{#key last}
			<!-- The dialog reads its own entry once: it still closes after the state has the next one. -->
			{@const entry = untrack(() => last!)}
			{@const words = kit.words()}
			<Modal
				open={panel.open === entry}
				title={entry.id ? words.editTitle : words.addTitle}
				rtl={kit.rtl()}
				onclose={() => close(entry)}
			>
				<Form {kit} target={entry} done={() => close(entry)} />
			</Modal>
		{/key}
	{/if}
{/snippet}

{#if kit.locale()}
	<LocaleProvider locale={kit.locale()!}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}
