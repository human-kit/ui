<script lang="ts" generics="F extends ChartGeoFeature">
	import { colorSteps } from '../internal/color-steps.js';
	import { fit, inRegion, project, regionPath } from '../internal/geo.js';
	import { point } from '../internal/point.svelte';
	import { rectDistance } from '../internal/rect.js';
	import { uniqueKeys } from '../internal/series.js';
	import { numberFormatter, pointName, pointTable, type PointRow } from '../internal/texts.js';
	import { EMPTY_WORD, useWords } from '../internal/words.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartTexts
	} from '../root/context.js';
	import { extent } from '../scales/color.js';
	import type { ChartGeoFeature, ChartGeoProps } from '../types.js';

	let {
		features,
		projection,
		value,
		label,
		key,
		valueLabel = '',
		valueFormat,
		emptyLabel,
		domain,
		steps = 5,
		class: className = ''
	}: ChartGeoProps<F> = $props();

	const ctx = useChartContext('Chart.Geo');
	const pointState = getChartPoints();

	const nameOf = (feature: F, index: number) =>
		label
			? label(feature)
			: String(
					(feature.properties as { name?: unknown } | null | undefined)?.name ??
						feature.id ??
						index + 1
				);

	// The regions on the plane of the projection. A new size or a new value does not project again.
	const plane = $derived.by(() => {
		const list = 'features' in features ? features.features : features;
		return list.flatMap((feature, index) => {
			const region = project(feature.geometry, projection);
			return region ? [{ feature, index, region }] : [];
		});
	});
	const cells = $derived.by(() => {
		const out = plane.map(({ feature, index }) => {
			const v = value(feature);
			const number = typeof v === 'number' && Number.isFinite(v) ? v : null;
			const point: ChartPoint<F> = {
				datum: feature,
				index,
				key: key?.(feature) ?? feature.id ?? index,
				series: '',
				x: nameOf(feature, index),
				y: number ?? NaN
			};
			return { point, value: number };
		});
		uniqueKeys(out.map((cell) => cell.point));
		return out;
	});
	const points = $derived(cells.map((cell) => cell.point as ChartPoint));

	const regions = $derived.by(() => {
		const { left, right, top, bottom } = ctx.margin;
		return fit(
			plane.map(({ region }) => region),
			[left, top, Math.max(0, ctx.width - left - right), Math.max(0, ctx.height - top - bottom)]
		);
	});

	const scale = $derived.by(() => {
		const values = cells.map((cell) => cell.value ?? NaN);
		return colorSteps(domain ?? extent(values), steps, values);
	});
	const colors = $derived(scale.colors);
	const format = $derived(numberFormatter(valueFormat, ctx.locale));
	const words = useWords(ctx, { empty: EMPTY_WORD }, () => ({ empty: emptyLabel }));
	const empty = $derived(words().empty);
	const texts = (i: number): ChartTexts => {
		const v = cells[i].value;
		return { key: String(points[i].x), values: [[valueLabel, v === null ? empty : format(v)]] };
	};

	const registration = ctx.register({
		read: () => (points.length ? [{ name: '', points, breaks: [] }] : []),
		anchor(_, i) {
			const [x0, y0, x1, y1] = regions[i].bounds;
			return [(x0 + x1) / 2, (y0 + y1) / 2, texts(i)];
		},
		// A small region can be in a large one, thus the smallest region is the nearest one.
		distance(_, i, px, py) {
			const [x0, y0, x1, y1] = regions[i].bounds;
			const box = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
			if (inRegion(regions[i], px, py)) return -1 / (1 + box.width * box.height);
			// A region that is smaller than a finger has the 12 pixels around it.
			if (Math.max(box.width, box.height) > 24) return Infinity;
			return rectDistance(box, px, py) / 0.09 + 1e-6;
		},
		table: (rowHeader) =>
			pointTable(
				points.map((p, i): PointRow => [p, texts(i)]),
				rowHeader ?? 'name',
				'',
				'value'
			),
		steps: () => scale.legend(format)
	});
	$effect(() => registration.unregister);
	// A map keeps its shape: a stretch would change it.
	ctx.keepShape(() => {
		const [x0, y0, x1, y1] = [0, 1, 2, 3].map((i) =>
			(i < 2 ? Math.min : Math.max)(...regions.map(({ bounds }) => bounds[i]))
		);
		return [x1 - x0, y1 - y0];
	});
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	// The attributes of the regions, made in one pass for each cause of a change.
	const names = $derived(points.map((p, i) => pointName(ctx, p, texts(i))));
	const paths = $derived(regions.map(regionPath));
	const extras = $derived(
		cells.map(({ value: v }) =>
			v === null
				? { empty: true }
				: { step: colors.step(v), style: `--value:${Math.round(colors(v) * 1000) / 1000}` }
		)
	);
</script>

<g class={className} data-mark="geo" fill="currentColor" fill-rule="evenodd">
	<g>
		{#each points as p, i (p.key)}
			{@render point(pointState, prefix + i, p, names[i], paths[i], extras[i])}
		{/each}
	</g>
</g>
