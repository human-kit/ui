<script lang="ts">
	/** The controls of a chart, its notices and its drawing. */
	import { untrack } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import * as Button from '../../button/index.parts.js';
	import * as Collapsible from '../../collapsible/index.parts.js';
	import { Input } from '../../input/index.js';
	import { Label } from '../../label/index.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import * as Menu from '../../menu/index.parts.js';
	import * as Select from '../../select/index.parts.js';
	import * as Switch from '../../switch/index.parts.js';
	import ChartView from './chart-view.svelte';
	import type { ChartController } from './controller.svelte.js';
	import { MAX_SERIES, noticeText } from './data.js';
	import { COUNT, type ChartModel, type ChartType } from './model.js';

	let {
		controller,
		height = 320,
		settings = true,
		class: className = '',
		...rest
	}: {
		controller: ChartController;
		height?: number;
		settings?: boolean;
	} & HTMLAttributes<HTMLDivElement> = $props();

	// The options of the grid are not reactive. The version tells a change of the language.
	const words = $derived.by(() => {
		void controller.version;
		return controller.words;
	});
	const locale = $derived.by(() => {
		void controller.version;
		return controller.locale;
	});
	const model = $derived(controller.model);

	/** A chart of many rows takes time: it then waits until the changes stop. */
	const SLOW = 24;
	let cost = 0;
	let shown = $state.raw<ReturnType<ChartController['read']> | undefined>();
	const compute = () => {
		const from = performance.now();
		shown = controller.read();
		cost = performance.now() - from;
	};
	$effect(() => {
		// Everything that a new table depends on.
		const grid = controller.host.grid;
		void [
			controller.version,
			controller.model,
			controller.cross,
			grid.ranges?.selected,
			grid.pivot?.active,
			grid.pivot?.model,
			grid.pivot?.controller.view,
			controller.options.chartMessages
		];
		if (cost <= SLOW) {
			untrack(compute);
			return;
		}
		const timer = setTimeout(compute, 160);
		return () => clearTimeout(timer);
	});

	const plan = $derived(shown?.plan);
	const table = $derived(shown?.table);
	const columns = $derived(controller.columns());
	const numbers = $derived(columns.filter((c) => c.kind === 'number'));

	type Option = { id: string; label: string };
	const TYPES: ChartType[] = ['bar', 'line', 'area', 'pie', 'donut', 'scatter', 'combined'];
	const types = $derived(TYPES.map((id) => ({ id, label: words.types[id] })));
	const sources = $derived(
		(['auto', 'rows', 'range', 'groups', 'pivot'] as const)
			.filter(
				(id) =>
					id === 'auto' ||
					id === 'rows' ||
					(id === 'range' && controller.host.grid.ranges) ||
					(id === 'groups' && controller.host.grid.expansion) ||
					(id === 'pivot' && controller.host.grid.pivot)
			)
			.map((id) => ({ id, label: words.sources[id] }))
	);
	const categories = $derived(
		(plan?.type === 'scatter' ? numbers : columns).map((c) => ({ id: c.id, label: c.label }))
	);
	const series = $derived([
		...numbers.map((c) => ({ id: c.id, label: c.label })),
		{ id: COUNT, label: words.count }
	]);
	const aggregates = $derived(
		(['auto', 'sum', 'avg', 'min', 'max', 'count'] as const).map((id) => ({
			id,
			label: words.aggregates[id]
		}))
	);
	const lineOptions = $derived(series.filter((s) => plan?.series.includes(s.id)));

	function change(next: Partial<ChartModel>) {
		const out: ChartModel = { ...model, ...next };
		for (const key in out)
			if (out[key as keyof ChartModel] === undefined) delete out[key as keyof ChartModel];
		controller.set(out);
	}

	let open = $state(false);
	let dataTable = $state(false);
	let figure: HTMLElement | null = $state(null);
	let failed = $state(false);

	async function download(format: 'svg' | 'png') {
		failed = false;
		try {
			await controller.download(format);
		} catch (error) {
			failed = true;
			console.warn('[Grid]: The chart image failed.', error);
		}
	}

	const emptyText = $derived(
		table?.empty
			? {
					empty: words.empty,
					needRange: words.needRange,
					needGroups: words.needGroups,
					needPivot: words.needPivot
				}[table.empty]
			: undefined
	);
</script>

{#snippet choose(
	label: string,
	options: readonly Option[],
	value: string | undefined,
	onValue: (id: string) => void
)}
	<Select.Root
		class="hkg-gc-field"
		items={[...options]}
		value={value ?? null}
		controlledValue
		onChange={(next) => {
			if (typeof next === 'string') onValue(next);
		}}
	>
		<Select.Label class="hkg-gc-label">{label}</Select.Label>
		<Select.Trigger class="hkg-gc-select">
			<Select.Value class="hkg-gc-value" />
			<span class="hkg-gc-chevron" aria-hidden="true"></span>
		</Select.Trigger>
		<Select.Popover class="hkg-gc-popover">
			<Select.List class="hkg-gc-list">
				{#each options as option (option.id)}
					<Select.Item id={option.id} textValue={option.label} class="hkg-gc-item">
						{option.label}
					</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>
{/snippet}

{#snippet many(
	label: string,
	options: readonly Option[],
	value: readonly string[],
	onValue: (ids: string[]) => void
)}
	<Select.Root
		class="hkg-gc-field"
		selectionMode="multiple"
		items={[...options]}
		value={[...value]}
		controlledValue
		onChange={(next) => {
			if (Array.isArray(next)) onValue(next.map(String));
		}}
	>
		<Select.Label class="hkg-gc-label">{label}</Select.Label>
		<Select.Trigger class="hkg-gc-select">
			<span class="hkg-gc-value">
				{options
					.filter((o) => value.includes(o.id))
					.map((o) => o.label)
					.join(', ') || '—'}
			</span>
			<span class="hkg-gc-chevron" aria-hidden="true"></span>
		</Select.Trigger>
		<Select.Popover class="hkg-gc-popover">
			<Select.List class="hkg-gc-list">
				{#each options as option (option.id)}
					<Select.Item id={option.id} textValue={option.label} class="hkg-gc-item">
						<span class="hkg-gc-check" aria-hidden="true"></span>
						{option.label}
					</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>
{/snippet}

{#snippet toggle(label: string, checked: boolean, onValue: (on: boolean) => void)}
	<Label class="hkg-gc-toggle">
		<Switch.Root class="hkg-gc-switch" {checked} controlledChecked onCheckedChange={onValue}>
			<Switch.Thumb class="hkg-gc-thumb" />
		</Switch.Root>
		<span>{label}</span>
	</Label>
{/snippet}

{#snippet text(
	label: string,
	value: string | undefined,
	onValue: (text: string | undefined) => void
)}
	<Label class="hkg-gc-field">
		<span class="hkg-gc-label">{label}</span>
		<Input
			class="hkg-gc-input"
			value={value ?? ''}
			oninput={(event) => onValue(event.currentTarget.value || undefined)}
		/>
	</Label>
{/snippet}

<LocaleProvider {locale}>
	<div
		{...rest}
		class={['hkg-gc', className]}
		style:--hkg-gc-plot="{height}px"
		data-settings={settings ? '' : undefined}
		role="group"
		aria-label={words.chart}
		data-grid-chart
		aria-busy={shown ? undefined : true}
	>
		{#if settings && plan}
			<Collapsible.Root bind:open>
				<div class="hkg-gc-bar">
					{@render choose(words.type, types, plan.type, (id) => change({ type: id as ChartType }))}
					<Collapsible.Trigger class="hkg-gc-button">{words.settings}</Collapsible.Trigger>
					<Button.Root
						class="hkg-gc-button"
						aria-pressed={dataTable}
						onclick={() => (dataTable = !dataTable)}
					>
						{words.table}
					</Button.Root>
					<Menu.Root>
						<Menu.Trigger class="hkg-gc-button" disabled={!!table?.empty}>
							{words.download}
						</Menu.Trigger>
						<Menu.Content class="hkg-gc-popover hkg-gc-menu">
							<Menu.Item class="hkg-gc-item" onAction={() => void download('svg')}>
								{words.svg}
							</Menu.Item>
							<Menu.Item class="hkg-gc-item" onAction={() => void download('png')}>
								{words.png}
							</Menu.Item>
						</Menu.Content>
					</Menu.Root>
				</div>
				<Collapsible.Panel class="hkg-gc-settings">
					<div class="hkg-gc-fields">
						{@render choose(words.source, sources, model.source ?? 'auto', (id) =>
							change({ source: id === 'auto' ? undefined : (id as ChartModel['source']) })
						)}
						{#if plan.source !== 'pivot'}
							{#if plan.source !== 'groups'}
								{@render choose(words.category, categories, plan.category, (id) =>
									change({ category: id })
								)}
							{/if}
							{@render many(words.series, series, plan.series, (ids) =>
								change({ series: ids.length ? ids.slice(0, MAX_SERIES) : undefined })
							)}
							{#if plan.type !== 'scatter'}
								{@render choose(words.aggregate, aggregates, model.aggregate ?? 'auto', (id) =>
									change({ aggregate: id === 'auto' ? undefined : (id as ChartModel['aggregate']) })
								)}
							{/if}
							{#if plan.type === 'combined'}
								{@render many(words.lines, lineOptions, plan.lines, (ids) =>
									change({ lines: ids })
								)}
							{/if}
						{/if}
						{@render text(words.title, model.title, (title) => change({ title }))}
						{#if plan.type !== 'pie' && plan.type !== 'donut'}
							{@render text(words.categoryTitle, model.categoryTitle, (categoryTitle) =>
								change({ categoryTitle })
							)}
							{@render text(words.valueTitle, model.valueTitle, (valueTitle) =>
								change({ valueTitle })
							)}
						{/if}
						<div class="hkg-gc-toggles">
							{#if plan.type === 'bar' || plan.type === 'area' || plan.type === 'combined'}
								{@render toggle(words.stacked, plan.stacked, (stacked) => change({ stacked }))}
							{/if}
							{#if plan.type === 'bar'}
								{@render toggle(words.horizontal, table?.horizontal ?? false, (horizontal) =>
									change({ horizontal })
								)}
							{/if}
							{@render toggle(
								words.legend,
								model.legend ??
									((table?.series.length ?? 0) > 1 || plan.type === 'pie' || plan.type === 'donut'),
								(legend) => change({ legend })
							)}
							{#if controller.host.grid.filtering && plan.source !== 'pivot'}
								{@render toggle(words.crossFilter, !!model.crossFilter, (crossFilter) =>
									change({ crossFilter })
								)}
							{/if}
						</div>
					</div>
				</Collapsible.Panel>
			</Collapsible.Root>
		{/if}
		{#if table}
			{#if table.notices.length}
				<p class="hkg-gc-notice">
					{table.notices.map((n) => noticeText(n, words, locale)).join(' ')}
				</p>
			{/if}
			{#if emptyText}
				<p class="hkg-gc-empty" style:min-height="{height}px" role="status">{emptyText}</p>
			{:else}
				<ChartView
					bind:element={figure}
					{table}
					{model}
					{words}
					{locale}
					{height}
					{dataTable}
					picked={controller.picked}
					onPick={controller.filters && table.source !== 'pivot'
						? (k) => controller.filter(table, k)
						: undefined}
				/>
			{/if}
		{:else}
			<div style:min-height="{height}px"></div>
		{/if}
		{#if failed}<p class="hkg-gc-notice" role="alert">{words.empty}</p>{/if}
	</div>
</LocaleProvider>

<style>
	:global(:where(.hkg-gc)) {
		display: flex;
		flex-direction: column;
		gap: 8px;
		box-sizing: border-box;
		min-width: 0;
		/* The plot and one line of legend, so the page does not move when the chart arrives. */
		min-height: calc(var(--hkg-gc-plot, 320px) + 28px);
		font-size: 0.875rem;
		line-height: 1.3;
	}
	/* And the row of controls, with its labels. */
	:global(:where(.hkg-gc[data-settings])) {
		min-height: calc(var(--hkg-gc-plot, 320px) + 88px);
	}
	:global(:where(.hkg-gc > *)) {
		flex: none;
	}
	:global(:where(.hkg-gc-bar)) {
		display: flex;
		align-items: end;
		gap: 8px;
		overflow: auto hidden;
		scrollbar-width: thin;
		padding: 2px;
		margin: -2px;
		white-space: nowrap;
	}
	:global(:where(.hkg-gc-bar > *)) {
		flex: none;
	}
	:global(:where(.hkg-gc .hkg-chart-legend)) {
		flex-wrap: nowrap;
		overflow: auto hidden;
		scrollbar-width: thin;
		white-space: nowrap;
	}
	:global(:where(.hkg-gc-settings)) {
		margin-top: 8px;
		border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
		border-radius: var(--hkg-radius, 8px);
	}
	:global(:where(.hkg-gc-fields)) {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
		gap: 10px 12px;
		padding: 12px;
	}
	:global(:where(.hkg-gc-field)) {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}
	:global(:where(.hkg-gc-label)) {
		font-size: 0.75rem;
		font-weight: 600;
	}
	:global(:where(.hkg-gc-select, .hkg-gc-button, .hkg-gc-input)) {
		box-sizing: border-box;
		min-height: 32px;
		margin: 0;
		padding: 4px 10px;
		border: 1px solid color-mix(in srgb, currentColor 28%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: transparent;
		color: inherit;
		font: inherit;
	}
	:global(:where(.hkg-gc-select)) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		min-width: 120px;
		cursor: pointer;
		text-align: start;
	}
	:global(:where(.hkg-gc-value)) {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global(:where(.hkg-gc-button)) {
		cursor: pointer;
	}
	:global(
		:where(
			.hkg-gc-button[aria-pressed='true'],
			.hkg-gc-button[aria-expanded='true']:not([aria-haspopup])
		)
	) {
		background: color-mix(in srgb, currentColor 10%, transparent);
	}
	:global(:where(.hkg-gc-button:disabled)) {
		cursor: default;
		opacity: 0.5;
	}
	:global(
		:where(
			.hkg-gc-select,
			.hkg-gc-button,
			.hkg-gc-input,
			.hkg-gc-switch,
			.hkg-gc-item
		):focus-visible
	),
	:global(:where(.hkg-gc-item[data-focus-visible])) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: 1px;
	}
	:global(:where(.hkg-gc-popover)) {
		z-index: 60;
		box-sizing: border-box;
		min-width: 180px;
		max-height: min(320px, 60vh);
		overflow: auto;
		padding: 4px;
		border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 8px 24px color-mix(in srgb, CanvasText 18%, transparent);
		font-size: 0.875rem;
	}
	:global(:where(.hkg-gc-list)) {
		outline: none;
	}
	:global(:where(.hkg-gc-item)) {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 32px;
		padding: 0 8px;
		border-radius: var(--hkg-radius, 4px);
		cursor: pointer;
		outline: none;
	}
	:global(:where(.hkg-gc-item:is([data-highlighted], [data-hovered], [data-focused]))) {
		background: color-mix(in srgb, CanvasText 8%, transparent);
	}
	:global(:where(.hkg-gc-item[aria-selected='true'])) {
		font-weight: 600;
	}
	:global(:where(.hkg-gc-check)) {
		box-sizing: border-box;
		width: 14px;
		height: 14px;
		border: 1px solid color-mix(in srgb, CanvasText 45%, transparent);
		border-radius: var(--hkg-radius, 3px);
	}
	:global(:where(.hkg-gc-item[aria-selected='true'] .hkg-gc-check)) {
		border-color: var(--hkg-accent, Highlight);
		background: var(--hkg-accent, Highlight);
		box-shadow: inset 0 0 0 2px Canvas;
	}
	:global(:where(.hkg-gc-toggles)) {
		display: flex;
		grid-column: 1 / -1;
		flex-wrap: wrap;
		gap: 8px 20px;
	}
	:global(:where(.hkg-gc-toggle)) {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 28px;
		cursor: pointer;
	}
	/* The track and the knob have one shape: round, or square with `--hkg-radius: 0`. There are
	   2px of track around the knob. */
	:global(:where(.hkg-gc-switch)) {
		position: relative;
		box-sizing: border-box;
		width: 30px;
		height: 18px;
		flex: none;
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--hkg-radius, 999px);
		background: color-mix(in srgb, CanvasText 55%, Canvas);
		cursor: pointer;
	}
	:global(:where(.hkg-gc-switch[aria-checked='true'])) {
		background: var(--hkg-accent, Highlight);
	}
	:global(:where(.hkg-gc-thumb)) {
		position: absolute;
		top: 1px;
		inset-inline-start: 1px;
		width: 14px;
		height: 14px;
		border-radius: var(--hkg-radius, 999px);
		background: Canvas;
		transition: inset-inline-start 120ms;
	}
	:global(:where(.hkg-gc-switch[aria-checked='true'] .hkg-gc-thumb)) {
		inset-inline-start: 13px;
		background: var(--hkg-accent-fg, HighlightText);
	}
	@media (prefers-reduced-motion: reduce) {
		:global(:where(.hkg-gc-thumb)) {
			transition: none;
		}
	}
	@media (forced-colors: active) {
		:global(:where(.hkg-gc-switch[aria-checked='true'])) {
			forced-color-adjust: none;
		}
		:global(:where(.hkg-gc-switch[aria-checked='false'] .hkg-gc-thumb)) {
			background: CanvasText;
		}
	}
	/* On a phone the four controls fit side by side. */
	@media (max-width: 480px) {
		:global(:where(.hkg-gc-bar)) {
			gap: 4px;
		}
		:global(:where(.hkg-gc-bar .hkg-gc-select)) {
			min-width: 80px;
		}
		:global(:where(.hkg-gc-bar :is(.hkg-gc-select, .hkg-gc-button))) {
			padding-inline: 5px;
			font-size: 0.8125rem;
		}
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-gc[data-settings])) {
			min-height: calc(var(--hkg-gc-plot, 320px) + 100px);
		}
		:global(:where(.hkg-gc-select, .hkg-gc-button, .hkg-gc-input, .hkg-gc-item, .hkg-gc-toggle)) {
			min-height: 44px;
		}
		:global(:where(.hkg-gc-input, .hkg-gc-select)) {
			font-size: 1rem;
		}
	}
	:global(:where(.hkg-gc-notice)) {
		margin: 0;
		font-size: 0.75rem;
		color: color-mix(in srgb, currentColor 72%, transparent);
	}
	:global(:where(.hkg-gc-empty)) {
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		margin: 0;
		padding: 16px;
		text-align: center;
	}
	:global(:where(.hkg-gc-chevron)) {
		width: 14px;
		height: 14px;
		flex: none;
		background: currentColor;
		mask: url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E')
			center / contain no-repeat;
	}
</style>
