<!--
	The editor of a list of options with search. The module of edits loads this file when such an editor
	first opens.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import * as ComboBox from '../../combobox/index.parts.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { adoptPanels } from '../filter/panel-styles.js';

	let {
		labels,
		initial,
		multiple,
		label,
		empty,
		locale,
		rtl,
		anchor,
		pick,
		ready
	}: {
		labels: string[];
		/** The positions of the selected options. */
		initial: number[];
		multiple: boolean;
		label: string;
		empty: string;
		locale: string | undefined;
		rtl: boolean;
		anchor: HTMLElement;
		pick(selected: number[]): void;
		ready(input: HTMLInputElement): void;
	} = $props();

	let selected = $state(untrack(() => initial.slice()));
	let open = $state(true);
	/** The text of the search. The field is empty at first, and shows the selected values behind it. */
	let query = $state('');
	let root = $state<HTMLElement>();
	const items = untrack(() => labels.map((text, id) => ({ id, text })));
	const summary = $derived(selected.map((k) => labels[k]).join(', '));

	$effect.pre(() => adoptPanels(anchor));
	onMount(() => ready(root!.querySelector('input')!));
</script>

{#snippet content()}
	<ComboBox.Root
		aria-label={label}
		{items}
		selectionMode={multiple ? 'multiple' : 'single'}
		value={multiple ? selected : (selected[0] ?? null)}
		bind:open
		autoHighlight
		inputValue={query}
		controlledInputValue
		onInputChange={(next) => (query = next)}
		onChange={(next) => {
			selected = Array.isArray(next) ? next.map(Number) : next == null ? [] : [Number(next)];
			pick(selected);
		}}
		class="hkg-combo"
	>
		<ComboBox.Input aria-label={label} placeholder={summary} title={summary} autocomplete="off" />
		<ComboBox.Popover class="hkg-options hkg-choices">
			<div dir={rtl ? 'rtl' : undefined}>
				<ComboBox.List aria-label={label}>
					{#each items as item (item.id)}
						<ComboBox.Item id={item.id} textValue={item.text} class="hkg-option hkg-value">
							{#if multiple}<span class="hkg-box" aria-hidden="true"></span>{/if}
							<span class="hkg-label">{item.text}</span>
							{#if !multiple && selected[0] === item.id}<span aria-hidden="true">✓</span>{/if}
						</ComboBox.Item>
					{/each}
					<ComboBox.Empty class="hkg-none">{empty}</ComboBox.Empty>
				</ComboBox.List>
			</div>
		</ComboBox.Popover>
	</ComboBox.Root>
{/snippet}

<div class="hkg-choose" bind:this={root}>
	{#if locale}
		<LocaleProvider {locale}>{@render content()}</LocaleProvider>
	{:else}
		{@render content()}
	{/if}
</div>
