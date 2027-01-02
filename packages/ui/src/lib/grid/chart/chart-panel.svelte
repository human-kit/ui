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
	import Icon from '../icon.svelte';
	import Choice from '../parts/choice.svelte';
	import Toggle from '../parts/toggle.svelte';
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
	<div class="hkg-field">
		<span class="hkg-name" aria-hidden="true">{label}</span>
		<Choice
			{label}
			value={value ?? ''}
			options={options.map((o) => [o.id, o.label] as const)}
			onchange={onValue}
		/>
	</div>
{/snippet}

{#snippet many(
	label: string,
	options: readonly Option[],
	value: readonly string[],
	onValue: (ids: string[]) => void
)}
	<Select.Root
		class="hkg-field"
		selectionMode="multiple"
		items={[...options]}
		value={[...value]}
		controlledValue
		onChange={(next) => {
			if (Array.isArray(next)) onValue(next.map(String));
		}}
	>
		<Select.Label class="hkg-name">{label}</Select.Label>
		<Select.Trigger class="hkg-select">
			<span>
				{options
					.filter((o) => value.includes(o.id))
					.map((o) => o.label)
					.join(', ') || '—'}
			</span>
			<Icon name="down" />
		</Select.Trigger>
		<Select.Popover class="hkg-options">
			<Select.List>
				{#each options as option (option.id)}
					<Select.Item id={option.id} textValue={option.label} class="hkg-option">
						<span class="hkg-box" aria-hidden="true"><Icon name="check" /></span>
						{option.label}
					</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>
{/snippet}

{#snippet toggle(label: string, checked: boolean, onValue: (on: boolean) => void)}
	<Toggle {label} {checked} onchange={onValue} />
{/snippet}

{#snippet text(
	label: string,
	value: string | undefined,
	onValue: (text: string | undefined) => void
)}
	<Label class="hkg-field">
		<span class="hkg-name">{label}</span>
		<Input
			class="hkg-in"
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
					<Choice
						label={words.type}
						value={plan.type}
						options={types.map((type) => [type.id, type.label] as const)}
						onchange={(id) => change({ type: id as ChartType })}
					/>
					<Collapsible.Trigger class="hkg-btn" data-active={open ? '' : undefined}>
						{words.settings}
					</Collapsible.Trigger>
					<Button.Root
						class="hkg-btn"
						aria-pressed={dataTable}
						onclick={() => (dataTable = !dataTable)}
					>
						{words.table}
					</Button.Root>
					<Menu.Root>
						<Menu.Trigger class="hkg-btn" disabled={!!table?.empty}>
							{words.download}
						</Menu.Trigger>
						<Menu.Content class="hkg-menu" aria-label={words.download}>
							<Menu.Item class="hkg-item" onAction={() => void download('svg')}>
								{words.svg}
							</Menu.Item>
							<Menu.Item class="hkg-item" onAction={() => void download('png')}>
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
				<p class="hkg-hint hkg-gc-notice">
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
		{#if failed}<p class="hkg-hint hkg-gc-notice" role="alert">{words.empty}</p>{/if}
	</div>
</LocaleProvider>

<style>
	:global(:where(.hkg-gc)) {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		box-sizing: border-box;
		min-width: 0;
		/* The plot, one line of legend and the controls, so the page does not move when the chart arrives. */
		min-height: calc(var(--hkg-gc-plot, 320px) + var(--hkg-gc-room, 28px));
		font-size: 0.875rem;
		line-height: 1.43;
	}
	:global(:where(.hkg-gc > *)) {
		flex: none;
	}
	:global(:where(.hkg-gc-bar)) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	:global(:where(.hkg-gc-bar .hkg-select)) {
		min-width: 7rem;
	}
	:global(:where(.hkg-gc .hkg-chart-legend)) {
		flex-wrap: nowrap;
		overflow: auto hidden;
		scrollbar-width: none;
		white-space: nowrap;
	}
	:global(:where(.hkg-gc-settings)) {
		margin-top: 0.75rem;
		border: 1px solid color-mix(in srgb, currentColor 11%, transparent);
		border-radius: var(--hkg-radius, 8px);
	}
	:global(:where(.hkg-gc-fields)) {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
		gap: 1rem;
		padding: 1rem;
	}
	:global(:where(.hkg-gc-toggles)) {
		display: flex;
		grid-column: 1 / -1;
		flex-wrap: wrap;
		gap: 0.5rem 1.25rem;
	}
	:global(:where(.hkg-gc-empty)) {
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		margin: 0;
		padding: 1rem;
		color: color-mix(in srgb, currentColor 65%, transparent);
		text-align: center;
	}
</style>
