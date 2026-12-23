<script lang="ts" generics="T">
	import { dev } from '../../internal/environment.js';
	import { read, type Channel } from '../internal/channel.js';
	import { circlePath } from '../internal/circle.js';
	import { layout, layoutAreaPath, placed } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { groupRows, inDataOrder, stackKey, withMissing } from '../internal/series.js';
	import { streamLayout } from '../internal/stream.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartStreamProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		offset = 'wiggle',
		r = 3,
		class: className = ''
	}: ChartStreamProps<T> = $props();

	const ctx = useChartContext('Chart.Stream');
	const pointState = getChartPointState();

	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);
	// A negative value has no thickness, thus it is not in the chart. No scale is read here.
	const rows = $derived.by(() => {
		const out = groupRows(
			data,
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			yChannel,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
		for (const s of out) s.points = s.points.filter((p) => +p.y >= 0);
		return withMissing(
			out.filter((s) => s.points.length),
			out
		);
	});
	$effect(() => {
		if (dev && yChannel && data.some((row, i) => Number(read(yChannel, row, i)) < 0)) {
			console.warn('Chart.Stream: a negative value has no thickness.');
		}
	});

	// The places of all of the series: numbers and dates in their order, categories as in the data.
	const places = $derived.by(() => {
		const all = new Map(inDataOrder(rows).map((p) => [stackKey(p.x), p.x]));
		const out = [...all.values()];
		return out.some((value) => typeof value === 'string') ? out : out.sort((a, b) => +a - +b);
	});
	// The layers have a value at each place. A series without a row there has no thickness.
	const layers = $derived.by(() => {
		const index = new Map(places.map((place, i) => [stackKey(place), i]));
		const values = rows.map((s) => {
			const out = new Array<number>(places.length).fill(0);
			for (const p of s.points) out[index.get(stackKey(p.x))!] += +p.y;
			return out;
		});
		return { index, ends: streamLayout(values, offset) };
	});
	const placeOf = (p: ChartPoint<T>) => layers.index.get(stackKey(p.x))!;
	const groups = $derived(
		withMissing(
			rows.map((s) => ({ ...s, points: [...s.points].sort((a, b) => placeOf(a) - placeOf(b)) })),
			rows
		)
	);

	const xs = $derived(places.map((place) => ctx.xScale(ctx.toX(place))));
	/** The largest distance between two places, for the space around a point. */
	const gap = $derived(
		xs.reduce((most, at, i) => (i ? Math.max(most, Math.abs(at - xs[i - 1])) : most), 1)
	);
	const spots = $derived(
		groups.map((s, si) =>
			s.points.map((p) => {
				const place = placeOf(p);
				const [a, b] = layers.ends[si][place].map((value) => ctx.yScale(value));
				return { place, x: xs[place], top: Math.min(a, b), bottom: Math.max(a, b) };
			})
		)
	);

	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: () => ({ x: places, y: layers.ends.flat(2) }),
		anchor(si, i) {
			const { x, top, bottom } = spots[si][i];
			return [x, (top + bottom) / 2];
		},
		// The layer under the pointer is the nearest one, also between two places: there its edges are
		// between the edges at the two places.
		distance(si, i, px, py) {
			const { place, x } = spots[si][i];
			const next = [place - 1, place + 1].find((j) => (px - x) * (xs[j] - x) > 0) ?? place;
			const part = next === place ? 0 : (px - x) / (xs[next] - x);
			if (part > 1) return Infinity;
			const [a, b] = [0, 1].map((end) => {
				const [from, to] = [place, next].map((j) => ctx.yScale(layers.ends[si][j][end]));
				return from + (to - from) * part;
			});
			const across = (Math.abs(px - x) / gap) * 8;
			const away = Math.max(Math.min(a, b) - py, 0, py - Math.max(a, b));
			return across * across + away * away;
		}
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	const areas = $derived(
		layers.ends.map((layer) => {
			const side = (end: 0 | 1) => layout(places.length, (j) => [xs[j], ctx.yScale(layer[j][end])]);
			return places.length ? layoutAreaPath(side(1), side(0), []) : '';
		})
	);
	const dots = $derived(
		spots.map((s) => s.map(({ x, top, bottom }) => circlePath(x, (top + bottom) / 2, r)))
	);
</script>

<g class={className} data-mark="stream" data-offset={offset} fill="currentColor">
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			<path d={placed(areas[si])} aria-hidden="true" data-stream-layer="" />
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					pointState.label(registration.id, p as ChartPoint),
					dots[si][i]
				)}
			{/each}
		</g>
	{/each}
</g>
