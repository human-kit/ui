<!-- All the filters in the side bar, and the builder. The side bar loads this file when the panel opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import * as Accordion from '../../accordion/index.parts.js';
	import * as Button from '../../button/index.parts.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { apiOf } from '../link.js';
	import Builder from './builder.svelte';
	import ColumnFilter from './column-filter.svelte';
	import { fieldsOf } from './model.js';
	import type { FilterKit, GridFilterApi } from './index.js';
	import { adoptPanels } from './panel-styles.js';

	let {
		grid,
		words
	}: {
		grid: object;
		words: { clearAll: string; filtered: string; advanced: string };
	} = $props();

	type Api = GridFilterApi & { kit(): FilterKit };
	const api = $derived(apiOf(grid)?.filtering as Api | undefined);
	const kit = $derived(api?.kit());
	const handle = () => grid as { columns: readonly { id: string }[]; filtering?: GridFilterApi };
	const columns = $derived(kit ? handle().columns.filter((c) => api!.filterable(c.id)) : []);
	const model = $derived(handle().filtering?.model);
	const filtered = $derived(new Set(model ? fieldsOf(model as never) : []));

	let open = $state<string[]>([]);
	/** An open filter starts again after a change from outside of the panel. */
	let revision = $state(0);
	let element: HTMLDivElement | undefined = $state();
	$effect(() => {
		void model;
		untrack(() => {
			if (element && !element.contains(element.ownerDocument.activeElement)) revision++;
		});
	});
	const styles = (node: HTMLElement) => adoptPanels(node);
	/** The advanced filter has no column. */
	const BUILDER = 'hkg:builder';
</script>

{#snippet chevron()}
	<svg class="hkg-sb-chevron" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
		<path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" />
	</svg>
{/snippet}

{#snippet content()}
	{#if kit && api}
		<div class="hkg-sb-filters" bind:this={element} use:styles>
			<div class="hkg-row hkg-end">
				<Button.Root
					class="hkg-btn"
					focusableWhenDisabled
					disabled={!model}
					onclick={() => {
						api.clear();
						revision++;
					}}>{words.clearAll}</Button.Root
				>
			</div>
			<Accordion.Root
				selectionMode="multiple"
				value={open}
				onChange={(next) => (open = next.map(String))}
				class="hkg-sb-list"
			>
				{#each columns as column (column.id)}
					{@const field = kit.column(column.id)}
					<Accordion.Item value={column.id} class="hkg-sb-item">
						<Accordion.Header class="hkg-sb-heading">
							<Accordion.Trigger class="hkg-sb-trigger">
								<span>{field.name}</span>
								{#if filtered.has(field.field)}
									<span class="hkg-sb-dot" aria-hidden="true"></span>
									<span class="hkg-sr">{words.filtered}</span>
								{/if}
								{@render chevron()}
							</Accordion.Trigger>
						</Accordion.Header>
						<Accordion.Panel region={false} class="hkg-sb-filter">
							{#if open.includes(column.id)}
								<div class="hkg-sb-stack">
									{#key revision}<ColumnFilter {kit} id={column.id} embedded />{/key}
								</div>
							{/if}
						</Accordion.Panel>
					</Accordion.Item>
				{/each}
				<Accordion.Item value={BUILDER} class="hkg-sb-item">
					<Accordion.Header class="hkg-sb-heading">
						<Accordion.Trigger class="hkg-sb-trigger">
							{words.advanced}
							{@render chevron()}
						</Accordion.Trigger>
					</Accordion.Header>
					<Accordion.Panel region={false} class="hkg-sb-filter">
						{#if open.includes(BUILDER)}
							<div class="hkg-sb-stack">
								{#key revision}<Builder {kit} embedded />{/key}
							</div>
						{/if}
					</Accordion.Panel>
				</Accordion.Item>
			</Accordion.Root>
		</div>
	{/if}
{/snippet}

{#if kit?.locale()}
	<LocaleProvider locale={kit.locale()}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}

<style>
	:global(:where(.hkg-sb-filters)) {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	:global(:where(.hkg-sb-item)) {
		border-bottom: 1px solid color-mix(in srgb, currentColor 14%, transparent);
	}
	:global(:where(.hkg-sb-heading)) {
		margin: 0;
		font: inherit;
	}
	:global(:where(.hkg-sb-trigger)) {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: 36px;
		padding-inline: 4px;
		cursor: pointer;
	}
	:global(:where(.hkg-sb-chevron)) {
		margin-inline-start: auto;
		flex: none;
		opacity: 0.6;
		rotate: -90deg;
	}
	:global(:where(.hkg-sb-trigger:dir(rtl) .hkg-sb-chevron)) {
		rotate: 90deg;
	}
	:global(:where(.hkg-sb-trigger[aria-expanded='true'] .hkg-sb-chevron)) {
		rotate: none;
	}
	:global(:where(.hkg-sb-trigger:focus-visible)) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: -2px;
	}
	:global(:where(.hkg-sb-dot)) {
		width: 7px;
		height: 7px;
		border-radius: var(--hkg-radius, 999px);
		background: var(--hkg-accent, Highlight);
		forced-color-adjust: none;
	}
	:global(:where(.hkg-sb-stack)) {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 4px 4px 12px;
	}
	:global(:where(.hkg-sb-filters .hkg-sr)) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-sb-trigger)) {
			min-height: var(--hkg-touch, 44px);
		}
	}
</style>
