<script lang="ts" generics="G extends object, I extends string = never">
	/**
	 * The panels at a side of a grid: the columns, the filters, the groups, the pivot, the chart and the
	 * panels of the application. Each panel loads when it opens.
	 */
	import { onMount, tick, untrack } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import Separator from '../../separator/separator.svelte';
	import * as ToggleGroup from '../../toggle-group/index.parts.js';
	import Icon from '../icon.svelte';
	import { apiOf } from '../link.js';
	import { phone } from '../parts/phone.js';
	import Sheet from '../parts/sheet.svelte';
	import { en, es } from './messages.js';
	import type { GridSideBarProps, SideBarState, SideTool } from './types.js';

	let {
		grid,
		value: valueProp = $bindable(),
		defaultOpen,
		onChange,
		tools,
		panels = [],
		side = 'right',
		messages,
		children,
		class: className,
		...rest
	}: GridSideBarProps<G, I> = $props();

	const id = $props.id();
	const MIN = 220;
	const MAX = 640;
	const WIDTH = 300;

	type Tool = 'columns' | 'filters' | 'groups' | 'pivot' | 'chart';
	const MEMBER: Record<Tool, string> = {
		columns: 'menus',
		filters: 'filtering',
		groups: 'expansion',
		pivot: 'pivot',
		chart: 'chart'
	};

	type Handle = {
		mounted?: boolean;
		visibleColumns?: unknown;
		filtering?: { active: boolean };
		expansion?: { expandAll(): void; collapseAll(): void; groupBy: readonly string[] };
	} & Record<string, unknown>;
	const handle = $derived(grid as unknown as Handle);
	const api = $derived(handle.mounted ? apiOf(grid) : undefined);
	const words = $derived.by(() => {
		// The options of the grid are not reactive. The columns tell each new layout, also of a new language.
		void handle.visibleColumns;
		return {
			...((api?.options.locale ?? '').toLowerCase().startsWith('es') ? es : en),
			...messages
		};
	});

	const items = $derived([
		...((tools ?? Object.keys(MEMBER)) as readonly (SideTool<G> & Tool)[])
			.filter((tool) => handle[MEMBER[tool]] !== undefined)
			.map((tool) => ({
				id: tool as string,
				label: words[tool as Tool],
				tool: tool as Tool,
				panel: undefined
			})),
		...panels.map((panel) => ({
			id: panel.id as string,
			label: panel.label,
			tool: undefined,
			panel
		}))
	]);

	/** The value when the application binds none. */
	let own = $state.raw<SideBarState>(untrack(() => ({ open: defaultOpen ?? null })));
	const value = keptProp(
		() => [rest.valueOf(), rest],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);
	const current = $derived(value.value ?? own);
	/** On a phone a panel is a sheet. One that is open from the start would cover the page before a tap. */
	let small = $state(false);
	let touched = $state(false);
	const first = untrack(() => current.open);
	onMount(() => void (small = phone()));
	const asked = $derived(!small || touched || current.open !== first);
	const item = $derived(asked ? items.find((entry) => entry.id === current.open) : undefined);
	/** The panels of the library. Each file loads when its panel first opens. */
	const PANELS = {
		columns: () => import('../menu/side-panel.svelte'),
		filters: () => import('../filter/side-panel.svelte'),
		groups: () => import('../group/group-panel.svelte'),
		pivot: () => import('../pivot/pivot-panel.svelte'),
		chart: () => import('../chart/grid-chart.svelte')
	} as const;
	/**
	 * The last panel stays in its sheet until the sheet is gone. A sheet opens when its content is there: it is as
	 * tall as that, and a sheet that grows after its motion moves below the finger.
	 */
	let last = $state.raw<(typeof items)[number]>();
	$effect.pre(() => {
		const next = item;
		if (!small || !next) return;
		if (!next.tool) {
			last = next;
			return;
		}
		let current = true;
		void PANELS[next.tool]().then(() => {
			if (current) last = next;
		});
		return () => (current = false);
	});
	const width = $derived(clamp(current.width ?? WIDTH));

	let element: HTMLDivElement | undefined = $state();
	/** The most that leaves room for the grid. */
	let room = $state(MAX);
	const limit = $derived(Math.max(MIN, Math.min(MAX, room)));
	function clamp(next: number) {
		return Math.round(Math.max(MIN, Math.min(MAX, next)));
	}
	const shownWidth = $derived(Math.min(width, limit));

	$effect(() => {
		if (!element || !children) return;
		const observer = new ResizeObserver(([entry]) => {
			room = Math.round(entry.contentRect.width) - 240;
		});
		observer.observe(element);
		return () => observer.disconnect();
	});

	function set(next: SideBarState) {
		touched = true;
		own = next;
		value.value = next;
		onChange?.(next);
	}
	const tabs = () => element?.querySelector<HTMLElement>(':scope>.hkg-sb-strip');
	async function close() {
		const was = current.open;
		set({ ...current, open: null });
		await tick();
		tabs()
			?.querySelector<HTMLElement>(`[data-panel="${CSS.escape(was ?? '')}"]`)
			?.focus();
	}
	function escape(event: KeyboardEvent) {
		// A list or a menu of the panel takes its own Escape.
		if (event.key !== 'Escape' || event.defaultPrevented) return;
		event.preventDefault();
		void close();
	}

	// ───── the width ─────
	function commit(next: number) {
		const width = Math.round(next);
		if (width !== current.width) set({ ...current, width });
	}
</script>

{#snippet tool(item: (typeof items)[number])}
	{#if item.panel}
		{@render item.panel.content()}
	{:else if !handle.mounted}
		<!-- The panels of the library read a mounted grid. -->
	{:else if item.tool === 'columns'}
		{#await PANELS.columns() then { default: Columns }}
			<Columns {grid} />
		{/await}
	{:else if item.tool === 'filters'}
		{#await PANELS.filters() then { default: Filters }}
			<Filters {grid} {words} />
		{/await}
	{:else if item.tool === 'groups'}
		{#await PANELS.groups() then { default: Groups }}
			<Groups grid={handle as never} orientation="vertical" />
			<div class="hkg-row">
				<Button.Root
					class="hkg-btn hkg-grow"
					focusableWhenDisabled
					disabled={!handle.expansion?.groupBy.length}
					onclick={() => handle.expansion?.expandAll()}>{words.expandAll}</Button.Root
				>
				<Button.Root
					class="hkg-btn hkg-grow"
					focusableWhenDisabled
					disabled={!handle.expansion?.groupBy.length}
					onclick={() => handle.expansion?.collapseAll()}>{words.collapseAll}</Button.Root
				>
			</div>
		{/await}
	{:else if item.tool === 'pivot'}
		{#await PANELS.pivot() then { default: Pivot }}
			<Pivot grid={handle as never} />
		{/await}
	{:else}
		{#await PANELS.chart() then { default: Chart }}
			<Chart grid={handle as never} height={260} />
		{/await}
	{/if}
{/snippet}

{#snippet main()}
	{#if children}<div class="hkg-sb-main">{@render children()}</div>{/if}
{/snippet}

<div
	{...rest}
	bind:this={element}
	class={['hkg-sb', className]}
	data-side={side}
	data-wrap={children ? '' : undefined}
	data-open={item?.id}
	style:--hkg-sb-width="{shownWidth}px"
	data-grid-side-bar
>
	{@render main()}
	<!-- The tabs come before the panel, so `Tab` goes from a tab into its panel. CSS puts them in place. -->
	<ToggleGroup.Root
		class="hkg-sb-strip"
		orientation="vertical"
		aria-label={words.panels}
		value={item ? [item.id] : []}
		onChange={(next) =>
			set({ ...current, open: next.length ? String(next[next.length - 1]) : null })}
	>
		{#each items as entry (entry.id)}
			<ToggleGroup.Item
				value={entry.id}
				class="hkg-sb-tab"
				data-panel={entry.id}
				aria-expanded={entry.id === item?.id}
				aria-controls={entry.id === item?.id ? `${id}-panel` : undefined}
			>
				<span class="hkg-sb-icon" aria-hidden="true">
					{#if entry.panel?.icon}
						{@render entry.panel.icon()}
					{:else}
						<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor">
							{#if entry.tool === 'columns'}
								<path d="M2.5 3.5h13v11h-13zM6.8 3.5v11M11.2 3.5v11" />
							{:else if entry.tool === 'filters'}
								<path d="M2.5 3.5h13L10.5 9.5v5l-3-1.5V9.5z" stroke-linejoin="round" />
							{:else if entry.tool === 'groups'}
								<path d="M2.5 4h13M6 9h9.5M6 14h9.5" /><path d="M2.5 9h1m-1 5h1" />
							{:else if entry.tool === 'pivot'}
								<path d="M2.5 2.5h13v13h-13zM2.5 6.5h13M6.5 2.5v13" />
							{:else if entry.tool === 'chart'}
								<path d="M2.5 2.5v13h13M6 13V9m3.5 4V5m3.500 8V7.500" />
							{:else}
								<path d="M3.5 2.500h11v13h-11zM6 6h6M6 9h6M6 12h3" />
							{/if}
						</svg>
					{/if}
					{#if entry.tool === 'filters' && handle.filtering?.active}
						<span class="hkg-sb-mark"></span>
					{/if}
				</span>
				<span class="hkg-sb-label">{entry.label}</span>
				{#if entry.tool === 'filters' && handle.filtering?.active}
					<span class="hkg-sb-sr">, {words.filtered}</span>
				{/if}
			</ToggleGroup.Item>
		{/each}
	</ToggleGroup.Root>
	{#if small}
		{#if last}
			<Sheet
				open={!!item && item.id === last.id}
				anchor={tabs()!}
				title={last.label}
				close={words.close}
				done={words.done}
				onclose={() => void close()}
				data-panel={last.id}
			>
				{#key last.id}{@render tool(last)}{/key}
			</Sheet>
		{/if}
	{:else if item}
		<!-- Escape in any control of the panel closes it. -->
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<section class="hkg-sb-panel" id="{id}-panel" aria-labelledby="{id}-title" onkeydown={escape}>
			<Separator
				class="hkg-sb-resize"
				orientation="vertical"
				pane={side === 'right' ? 'after' : 'before'}
				value={shownWidth}
				min={MIN}
				max={limit}
				step={16}
				largeStep={64}
				onValueChange={commit}
				aria-label={words.resize}
				aria-controls="{id}-panel"
			/>
			<div class="hkg-sb-box">
				<div class="hkg-sb-head">
					<h2 class="hkg-title hkg-sb-title" id="{id}-title">{item.label}</h2>
					<Button.Root class="hkg-btn hkg-icon" data-plain aria-label={words.close} onclick={close}>
						<Icon name="close" />
					</Button.Root>
				</div>
				{#key item.id}
					<div class="hkg-sb-body" data-panel={item.id}>{@render tool(item)}</div>
				{/key}
			</div>
		</section>
	{/if}
</div>

<style>
	:global(:where(.hkg-sb)) {
		position: relative;
		display: flex;
		align-items: stretch;
		min-width: 0;
		font-size: 0.875rem;
	}
	:global(:where(.hkg-sb[data-wrap])) {
		container: hkg-sb / inline-size;
		width: 100%;
	}
	:global(:where(.hkg-sb-main)) {
		flex: 1;
		min-width: 0;
	}
	/* The strip is at the outer edge, at each side. */
	:global(:where(.hkg-sb > .hkg-sb-panel)) {
		order: 1;
	}
	:global(:where(.hkg-sb > .hkg-sb-strip)) {
		order: 2;
	}
	:global(:where(.hkg-sb[data-side='left'] > .hkg-sb-strip)) {
		order: -2;
		border-inline: 0 solid color-mix(in srgb, currentColor 11%, transparent);
		border-inline-end-width: 1px;
		margin-inline: 0 -1px;
	}
	:global(:where(.hkg-sb[data-side='left'] > .hkg-sb-panel)) {
		order: -1;
	}
	:global(:where(.hkg-sb-strip)) {
		display: flex;
		flex: none;
		flex-direction: column;
		gap: 2px;
		width: 4.5rem;
		box-sizing: border-box;
		padding: 0.25rem;
		/* Its line lies on the line of the frame of the grid. */
		margin-inline-start: -1px;
		position: relative;
		border-inline-start: 1px solid color-mix(in srgb, currentColor 11%, transparent);
	}
	:global(:where(.hkg-sb-tab)) {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		box-sizing: border-box;
		min-height: 3.25rem;
		margin: 0;
		padding: 0.5rem 0.125rem;
		border: 0;
		border-radius: var(--hkg-radius, 6px);
		background: none;
		color: color-mix(in srgb, currentColor 70%, transparent);
		font: inherit;
		font-size: 0.75rem;
		line-height: 1.2;
		text-align: center;
		overflow-wrap: anywhere;
		cursor: pointer;
		transition: background-color 100ms;
	}
	@media (hover: hover) {
		:global(:where(.hkg-sb-tab:hover)) {
			background: color-mix(in srgb, currentColor 6%, transparent);
		}
	}
	:global(:where(.hkg-sb-tab[aria-expanded='true'])) {
		background: color-mix(in srgb, currentColor 8%, transparent);
		color: inherit;
	}
	:global(:where(.hkg-sb-tab:focus-visible)) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: -2px;
	}
	:global(:where(.hkg-sb-icon)) {
		position: relative;
		display: flex;
	}
	:global(:where(.hkg-sb-mark)) {
		position: absolute;
		inset-block-start: -2px;
		inset-inline-end: -4px;
		width: 8px;
		height: 8px;
		border-radius: 999px;
		background: var(--hkg-ink);
		forced-color-adjust: none;
	}
	:global(:where(.hkg-sb-sr)) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	:global(:where(.hkg-sb-panel)) {
		position: relative;
		flex: none;
		box-sizing: border-box;
		width: var(--hkg-sb-width);
		min-height: 240px;
		background: var(--hkg-paper);
		color: var(--hkg-ink);
		border-inline-start: 1px solid color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
		animation: hkg-sb-in 140ms ease-out;
	}
	:global(:where(.hkg-sb[data-side='left'] > .hkg-sb-panel)) {
		border-inline: 0 solid color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
		border-inline-end-width: 1px;
	}
	@keyframes -global-hkg-sb-in {
		from {
			opacity: 0;
		}
	}
	/* Out of the flow: the content of a panel never changes the height of the grid. */
	:global(:where(.hkg-sb-box)) {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
	}
	:global(:where(.hkg-sb-head)) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding-block: 0.25rem;
		padding-inline: 1rem 0.25rem;
		border-bottom: 1px solid color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
	}
	/* The title of the panel says it already: the panel of groups keeps its own for a screen reader. */
	:global(:is(.hkg-sb-body, .hkg-sheet-body) .hkg-gp-title) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	:global(.hkg-sb-head > .hkg-sb-title) {
		font-size: 0.875rem;
	}
	:global(:where(.hkg-sb-body)) {
		flex: 1;
		min-height: 0;
		overflow: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1rem;
	}
	:global(:where(.hkg-sb-body > *)) {
		flex: none;
	}
	/* The panel is the box of the groups: they need no second one. */
	:global(:is(.hkg-sb-body, .hkg-sheet-body) > .hkg-gp) {
		border: 0;
		padding: 0;
	}
	:global(:where(.hkg-sb-resize)) {
		position: absolute;
		inset-block: 0;
		inset-inline-start: -4px;
		z-index: 2;
		width: 8px;
		cursor: col-resize;
		touch-action: none;
	}
	:global(:where(.hkg-sb[data-side='left'] > .hkg-sb-panel > .hkg-sb-resize)) {
		inset-inline: auto -4px;
	}
	:global(:where(.hkg-sb-resize:hover, .hkg-sb-resize:focus-visible)) {
		background: color-mix(in srgb, var(--hkg-accent, Highlight) 40%, transparent);
		outline: none;
	}
	/* In a narrow place the tabs are a row above the grid, which gets all the width. A panel covers the grid. */
	@container hkg-sb (max-width: 560px) {
		:global(:where(.hkg-sb > .hkg-sb-strip)) {
			position: absolute;
			inset: 0 0 auto;
			flex-direction: row;
			width: auto;
			height: var(--hkg-control);
			margin: 0;
			padding: 0;
			border: 0;
			overflow-x: auto;
			scrollbar-width: none;
		}
		:global(:where(.hkg-sb-tab)) {
			flex: none;
			flex-direction: row;
			gap: 0.5rem;
			min-height: 0;
			padding: 0 0.75rem;
			font-size: 0.875rem;
			white-space: nowrap;
		}
		:global(:where(.hkg-sb-main)) {
			margin-top: calc(var(--hkg-control) + 0.5rem);
		}
		:global(:where(.hkg-sb > .hkg-sb-panel)) {
			position: absolute;
			inset: calc(var(--hkg-control) + 0.5rem) 0 0;
			z-index: 5;
			width: 100%;
			border: 1px solid color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
		}
		:global(:where(.hkg-sb-resize)) {
			display: none;
		}
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-sb-resize)) {
			width: 20px;
			inset-inline-start: -10px;
		}
		@container hkg-sb (max-width: 560px) {
			:global(:where(.hkg-sb > .hkg-sb-strip)) {
				height: var(--hkg-touch);
			}
			:global(:where(.hkg-sb-main)) {
				margin-top: calc(var(--hkg-touch) + 0.5rem);
			}
			:global(:where(.hkg-sb > .hkg-sb-panel)) {
				top: calc(var(--hkg-touch) + 0.5rem);
			}
		}
	}
	/* On a phone the panel is a sheet, also before the page knows its width. */
	@media (max-width: 600px) {
		:global(.hkg-sb > .hkg-sb-panel) {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(:where(.hkg-sb-panel)) {
			animation: none;
		}
	}
	@media (forced-colors: active) {
		:global(:where(.hkg-sb-tab[aria-expanded='true'])) {
			outline: 2px solid Highlight;
			outline-offset: -2px;
		}
		:global(:where(.hkg-sb-resize:focus-visible)) {
			background: Highlight;
		}
	}
</style>
