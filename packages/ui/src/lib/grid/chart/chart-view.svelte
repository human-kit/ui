<script lang="ts">
	/** The drawing of one table with the parts of `Chart`. */
	import * as Chart from '../../chart/index.parts.js';
	import { scaleBand } from '../../chart/scales/band.js';
	import { scaleTime } from '../../chart/scales/time.js';
	import type { ChartPoint } from '../../chart/root/context.js';
	import type { ChartDatum, ChartTable } from './data.js';
	import type { GridChartMessages } from './messages.js';
	import type { ChartModel } from './model.js';

	let {
		table,
		model,
		words,
		locale,
		height = 320,
		width,
		picked,
		onPick,
		dataTable = false,
		element = $bindable()
	}: {
		table: ChartTable;
		model: ChartModel;
		words: GridChartMessages;
		locale: string | undefined;
		height?: number;
		/** Without it, the chart fills its container. */
		width?: number;
		/** The category whose filter is on. */
		picked?: string;
		/** With it, a click on a category calls it with the place of the category. */
		onPick?: (k: number) => void;
		/** Shows the table of the data. */
		dataTable?: boolean;
		/** The element of the chart. */
		element?: HTMLElement | null;
	} = $props();

	/** The corners of the bars go with the ones of the controls: square with `--hkg-radius: 0`. */
	const corner =
		typeof document !== 'undefined' &&
		/^0[a-z]*$/.test(
			getComputedStyle(document.documentElement).getPropertyValue('--hkg-radius').trim()
		)
			? 0
			: 4;

	const pie = $derived(table.type === 'pie' || table.type === 'donut');
	const single = $derived(table.series.length === 1);
	const series = $derived(single ? undefined : 's');
	const horizontal = $derived(table.horizontal && table.type === 'bar');
	const legend = $derived(model.legend ?? (pie || !single));
	const bars = $derived.by(() => {
		if (table.type !== 'combined') return table.data;
		const names = new Set(table.series.filter((s) => !s.line).map((s) => s.name));
		return table.data.filter((d) => names.has(d.s));
	});
	const lines = $derived.by(() => {
		if (table.type !== 'combined') return table.data;
		const names = new Set(table.series.filter((s) => s.line).map((s) => s.name));
		return table.data.filter((d) => names.has(d.s));
	});
	const categoryName = $derived(model.categoryTitle || table.categoryLabel || words.category);
	const valueName = $derived(model.valueTitle || table.valueLabel || undefined);
	const label = $derived(
		model.title
			? undefined
			: table.type === 'scatter'
				? words.of(table.series.map((s) => s.name).join(', '), table.categoryLabel)
				: words.of(table.series.map((s) => s.name).join(', '), categoryName)
	);
	/** The mark of the filter that is on: the other categories fade. */
	const highlight = $derived.by(() => {
		if (picked === undefined) return undefined;
		const category = table.categories.find((c) => c.label === picked);
		if (!category) return undefined;
		return table.time ? [category.date!] : [category.label];
	});
	const pick = $derived(
		onPick
			? (point: ChartPoint<ChartDatum>) => {
					onPick(point.datum.k);
				}
			: undefined
	);
	const format = { maximumFractionDigits: 2 } as const;
</script>

<div
	class="hkg-chart"
	data-grid-chart-view={table.type}
	data-single={single ? '' : undefined}
	data-pickable={onPick ? '' : undefined}
>
	{#if table.type === 'scatter'}
		<Chart.Root
			bind:element
			data={table.dots}
			x="x"
			y="y"
			{series}
			{height}
			{width}
			{locale}
			xScale={{ zero: false, nice: true }}
			yScale={{ zero: false, nice: true }}
			xFormat={format}
			yFormat={format}
			xLabel={categoryName}
			yLabel={single ? valueName : undefined}
			aria-label={label}
		>
			{#if model.title}<Chart.Title class="hkg-chart-title">{model.title}</Chart.Title>{/if}
			<Chart.Plot>
				<Chart.Grid />
				<Chart.Axis position="bottom" />
				<Chart.Axis position="left" label={model.valueTitle ?? (single ? valueName : '')} />
				<Chart.Dot r={4} />
			</Chart.Plot>
			{#if legend}<Chart.Legend class="hkg-chart-legend" />{/if}
			<Chart.Tooltip class="hkg-chart-tip" />
			<Chart.DataTable
				visibility={dataTable ? 'visible' : 'screen-reader'}
				class="hkg-chart-data"
			/>
		</Chart.Root>
	{:else}
		<Chart.Root
			bind:element
			data={table.data}
			x={horizontal ? 'v' : table.time ? 'd' : 'c'}
			y={horizontal ? 'c' : 'v'}
			{series}
			key="k"
			{height}
			{width}
			{locale}
			{highlight}
			selected={null}
			onSelect={pick}
			xScale={horizontal
				? undefined
				: table.time
					? { type: scaleTime }
					: { type: scaleBand, padding: 0.2 }}
			yScale={horizontal ? { type: scaleBand, padding: 0.2 } : undefined}
			xFormat={horizontal ? format : undefined}
			yFormat={horizontal ? undefined : format}
			xLabel={horizontal ? valueName : categoryName}
			yLabel={horizontal ? categoryName : valueName}
			aria-label={label}
		>
			{#if model.title}<Chart.Title class="hkg-chart-title">{model.title}</Chart.Title>{/if}
			<Chart.Plot>
				{#if pie}
					<Chart.Arc inner={table.type === 'donut' ? 0.6 : 0} />
				{:else}
					<Chart.Grid axis={horizontal ? 'x' : 'y'} />
					<Chart.Axis
						position="bottom"
						label={horizontal ? (model.valueTitle ?? '') : (model.categoryTitle ?? '')}
						skipOverlap
					/>
					<Chart.Axis
						position="left"
						label={horizontal ? (model.categoryTitle ?? '') : (model.valueTitle ?? '')}
					/>
					{#if table.type === 'line'}
						<Chart.Line r={table.categories.length > 60 ? 0 : 4} />
					{:else if table.type === 'area'}
						<Chart.Area stacked={table.stacked} />
					{:else if table.type === 'combined'}
						<Chart.Bar data={bars} layout={table.stacked ? 'stacked' : 'grouped'} radius={corner} />
						<Chart.Line data={lines} r={table.categories.length > 60 ? 0 : 4} />
					{:else}
						<Chart.Bar layout={table.stacked ? 'stacked' : 'grouped'} radius={corner} />
					{/if}
				{/if}
			</Chart.Plot>
			{#if legend}<Chart.Legend class="hkg-chart-legend" />{/if}
			<Chart.Tooltip class="hkg-chart-tip" follow={table.type === 'bar'} />
			<Chart.DataTable
				visibility={dataTable ? 'visible' : 'screen-reader'}
				class="hkg-chart-data"
			/>
		</Chart.Root>
	{/if}
</div>

<style>
	/* The colors of the series. They are safe for the most common color vision differences. */
	:global(:where(.hkg-chart)) {
		--_c0: var(--hkg-chart-1, light-dark(#257de0, #338ced));
		--_c1: var(--hkg-chart-2, light-dark(#f47230, #e76624));
		--_c2: var(--hkg-chart-3, light-dark(#00b894, #00a888));
		--_c3: var(--hkg-chart-4, light-dark(#f2a600, #d28e05));
		--_c4: var(--hkg-chart-5, light-dark(#ee7fac, #e24d8b));
		--_c5: var(--hkg-chart-6, light-dark(#008a17, #0aac23));
		--_c6: var(--hkg-chart-7, light-dark(#6a4ce2, #9887ef));
		--_c7: var(--hkg-chart-8, light-dark(#ec4647, #eb6263));
		--_surface: var(--hkg-chart-surface, Canvas);
		min-width: 0;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
	}
	:global(:where(.hkg-chart [data-chart])) {
		margin: 0;
	}
	:global(:where(.hkg-chart [data-plot])) {
		display: block;
		overflow: visible;
		color: var(--_c0);
	}
	:global(
		:where(
			.hkg-chart [data-series-index='0'],
			.hkg-chart [data-category-index='0'],
			.hkg-chart [data-series-index='8']
		)
	) {
		--_c: var(--_c0);
	}
	:global(:where(.hkg-chart [data-series-index='1'], .hkg-chart [data-category-index='1'])) {
		--_c: var(--_c1);
	}
	:global(:where(.hkg-chart [data-series-index='2'], .hkg-chart [data-category-index='2'])) {
		--_c: var(--_c2);
	}
	:global(:where(.hkg-chart [data-series-index='3'], .hkg-chart [data-category-index='3'])) {
		--_c: var(--_c3);
	}
	:global(:where(.hkg-chart [data-series-index='4'], .hkg-chart [data-category-index='4'])) {
		--_c: var(--_c4);
	}
	:global(:where(.hkg-chart [data-series-index='5'], .hkg-chart [data-category-index='5'])) {
		--_c: var(--_c5);
	}
	:global(:where(.hkg-chart [data-series-index='6'], .hkg-chart [data-category-index='6'])) {
		--_c: var(--_c6);
	}
	:global(:where(.hkg-chart [data-series-index='7'], .hkg-chart [data-category-index='7'])) {
		--_c: var(--_c7);
	}
	:global(.hkg-chart g[data-series-index], .hkg-chart path[data-category-index]) {
		color: var(--_c, var(--_c0));
	}
	/* The text of the chart keeps the color of the text. */
	:global(:where(.hkg-chart [data-axis])) {
		color: color-mix(in srgb, CanvasText 68%, var(--_surface));
	}
	:global(:where(.hkg-chart [data-axis] line)) {
		stroke: color-mix(in srgb, CanvasText 22%, transparent);
	}
	:global(:where(.hkg-chart [data-axis-label])) {
		font-weight: 600;
	}
	:global(:where(.hkg-chart [data-grid])) {
		color: color-mix(in srgb, CanvasText 10%, transparent);
	}
	:global(:where(.hkg-chart [data-line])) {
		fill: none;
		stroke-width: 2px;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	:global(:where(.hkg-chart [data-area])) {
		opacity: 0.12;
	}
	:global(:where(.hkg-chart [data-stacked] [data-area])) {
		opacity: 0.8;
		stroke: var(--_surface);
		stroke-width: 1px;
	}
	/* A gap of the color of the page between parts that touch. */
	:global(
		:where(
			.hkg-chart [data-mark='bar'] [data-bar],
			.hkg-chart [data-mark='arc'] [data-point],
			.hkg-chart [data-mark='dot'] [data-point]
		)
	) {
		stroke: var(--_surface);
		stroke-width: 1px;
	}
	:global(:where(.hkg-chart [data-muted])) {
		opacity: 0.3;
	}
	:global(:where(.hkg-chart[data-pickable] [data-point])) {
		cursor: pointer;
	}
	:global(.hkg-chart [data-point]:focus) {
		outline: none;
	}
	:global(.hkg-chart [data-point][data-focus-visible]) {
		outline: 2px solid CanvasText;
		outline-offset: 2px;
	}
	:global(:where(.hkg-chart-title)) {
		margin-bottom: 8px;
		font-size: 0.875rem;
		font-weight: 600;
		text-align: start;
	}
	:global(:where(.hkg-chart-legend)) {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin: 8px 0 0;
		padding: 0;
		list-style: none;
	}
	:global(:where(.hkg-chart-legend li)) {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	:global(:where(.hkg-chart-legend [data-swatch])) {
		flex: none;
		width: 10px;
		height: 10px;
		border-radius: var(--hkg-radius, 3px);
		background: var(--_c, var(--_c0));
		color: var(--_c, var(--_c0));
	}
	:global(:where(.hkg-chart-legend [data-swatch] svg)) {
		display: block;
	}
	/* A dot chart has a shape for each series. */
	:global(:where(.hkg-chart-legend [data-symbol] [data-swatch])) {
		width: 12px;
		height: 12px;
		background: none;
	}
	:global(:where(.hkg-chart-tip)) {
		z-index: 30;
		padding: 0.375rem 0.625rem;
		border: 1px solid color-mix(in srgb, CanvasText 11%, Canvas);
		border-radius: var(--hkg-radius, 6px);
		background: var(--_surface);
		color: CanvasText;
		box-shadow:
			0 4px 6px -1px rgb(0 0 0 / 0.1),
			0 2px 4px -2px rgb(0 0 0 / 0.1);
		font-size: 0.8125rem;
		white-space: nowrap;
		pointer-events: none;
	}
	:global(table:where(.hkg-chart-data:not([data-visibility='screen-reader']))) {
		width: 100%;
		margin-top: 12px;
		border-collapse: collapse;
	}
	:global(:where(.hkg-chart-data th, .hkg-chart-data td)) {
		padding: 4px 8px;
		border-bottom: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
		text-align: end;
	}
	:global(:where(.hkg-chart-data th:first-child, .hkg-chart-data td:first-child)) {
		text-align: start;
	}
	@media (forced-colors: active) {
		:global(.hkg-chart) {
			--_c0: CanvasText;
			--_c1: Highlight;
			--_c2: LinkText;
			--_c3: GrayText;
			--_c4: CanvasText;
			--_c5: Highlight;
			--_c6: LinkText;
			--_c7: GrayText;
		}
		:global(.hkg-chart [data-swatch]) {
			forced-color-adjust: none;
		}
		:global(.hkg-chart [data-series-index='1'] [data-line]) {
			stroke-dasharray: 6 4;
		}
		:global(.hkg-chart [data-series-index='2'] [data-line]) {
			stroke-dasharray: 2 4;
		}
		:global(.hkg-chart [data-series-index='3'] [data-line]) {
			stroke-dasharray: 10 4 2 4;
		}
	}
</style>
