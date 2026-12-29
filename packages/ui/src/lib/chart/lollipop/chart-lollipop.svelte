<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { read, type Channel } from '../internal/channel.js';
	import { round, placed } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { clampTo, rectDistance } from '../internal/rect.js';
	import { groupRows, inDataOrder, stackKey, withMissing } from '../internal/series.js';
	import { SYMBOLS, symbolPath } from '../internal/symbol.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartLollipopProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		stem = 'zero',
		r = 5,
		symbol = 'auto',
		class: className = ''
	}: ChartLollipopProps<T> = $props();

	const ctx = useChartContext('Chart.Lollipop');
	const pointState = getChartPoints();

	const source = $derived((data ?? ctx.data) as readonly T[]);
	const xChannel = $derived((x ?? ctx.x) as Channel<T, ChartValue> | undefined);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);

	// Categories on the y axis make horizontal stems, as they make horizontal bars.
	const horizontal = $derived(
		!!yChannel && source.some((row, i) => typeof read(yChannel, row, i) === 'string')
	);

	// The domains come from these points, thus they do not read a scale.
	const rows = $derived(
		groupRows(
			source,
			xChannel,
			yChannel,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		)
	);
	const placeOf = (p: ChartPoint<T>) => (horizontal ? ctx.toY(p.y) : ctx.toX(p.x));
	const valueOf = (p: ChartPoint<T>) => (horizontal ? ctx.toX(p.x) : ctx.toY(p.y));
	// The points of a series in the order of their places, thus the arrows go along the axis.
	const groups = $derived(
		withMissing(
			rows.map((s) => ({
				...s,
				points: [...s.points].sort((a, b) => placeOf(a) - placeOf(b))
			})),
			rows
		)
	);

	const across = $derived(horizontal ? ctx.yScale : ctx.xScale);
	const along = $derived(horizontal ? ctx.xScale : ctx.yScale);
	const base = $derived(clampTo(along, 0));

	/** The place and the value of each point, in pixels: stems from zero are side by side. */
	const spots = $derived(
		groups.map((s, si) => {
			const step = stem === 'zero' ? (across.bandwidth * 0.8) / groups.length : 0;
			const shift = (si - (groups.length - 1) / 2) * step;
			return s.points.map((p) => [across(placeOf(p)) + shift, clampTo(along, valueOf(p))] as const);
		})
	);
	const at = ([place, value]: readonly [number, number]) =>
		horizontal ? ([value, place] as const) : ([place, value] as const);

	// The stems are one path for each series. The stems between the points of a place are one path.
	const stems = $derived.by(() => {
		const line = (place: number, from: number, to: number) =>
			horizontal
				? `M${round(from)},${round(place)}H${round(to)}`
				: `M${round(place)},${round(from)}V${round(to)}`;
		if (stem === 'zero') {
			return spots.map((s) => s.map(([place, value]) => line(place, base, value)).join(''));
		}
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const ends = new Map<string | number, [place: number, low: number, high: number]>();
		groups.forEach((s, si) =>
			s.points.forEach((p, i) => {
				const [place, value] = spots[si][i];
				const id = stackKey(horizontal ? p.y : p.x);
				const [, low, high] = ends.get(id) ?? [0, value, value];
				ends.set(id, [place, Math.min(low, value), Math.max(high, value)]);
			})
		);
		return [
			[...ends.values()]
				.filter(([, low, high]) => high > low)
				.map((end) => line(...end))
				.join('')
		];
	});

	const shapeOf = (si: number) => (symbol === 'auto' ? SYMBOLS[si % SYMBOLS.length] : symbol);

	// A mark with data or channels of its own adds its values to the domains.
	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: own
			? () => ({
					x: inDataOrder(rows).map((p) => p.x),
					y: inDataOrder(rows).map((p) => p.y)
				})
			: undefined,
		anchor(si, i) {
			const [px, py] = at(spots[si][i]);
			return [px, py];
		},
		// The stem is part of the point, thus a pointer on a stem finds its value.
		distance(si, i, px, py) {
			const [place, value] = spots[si][i];
			const from = stem === 'zero' ? base : value;
			const [start, length] = [Math.min(from, value) - r, Math.abs(from - value) + 2 * r];
			const [cx, cy] = [place - r, start];
			return rectDistance(
				horizontal
					? { x: cy, y: cx, width: length, height: 2 * r }
					: { x: cx, y: cy, width: 2 * r, height: length },
				px,
				py
			);
		},
		horizontal: () => horizontal,
		symbol: (si) => ({ name: shapeOf(si), d: symbolPath(shapeOf(si), 40) })
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	// The symbol is drawn at 0,0 and moved there: a stretched drawing keeps its center in place.
	const places = $derived(
		spots.map((s) =>
			s.map((spot) => {
				const [x, y] = at(spot).map(round);
				const origin = ctx.origin(x, y);
				return {
					transform: `translate(${[x, y]})`,
					glyph: true,
					// No `style` at all without one: WebKit would write an empty one at hydration.
					...(origin && { style: `transform-box:view-box;transform-origin:${origin}` })
				};
			})
		)
	);
</script>

<g
	class={className}
	data-mark="lollipop"
	data-orientation={horizontal ? 'horizontal' : 'vertical'}
	data-stem={stem}
	fill="currentColor"
>
	{#each groups as s, si (s.name)}
		{@const shape = shapeOf(si)}
		{@const d = symbolPath(shape, Math.PI * Math.max(r, 0) ** 2)}
		<g
			role="group"
			aria-label={s.name || undefined}
			data-series={s.name || undefined}
			data-symbol={shape}
		>
			{#if stems[si]}
				<path d={placed(stems[si])} stroke="currentColor" aria-hidden="true" data-stems="" />
			{/if}
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					pointState.label(registration.id, p as ChartPoint),
					d,
					places[si][i]
				)}
			{/each}
		</g>
	{/each}
</g>
