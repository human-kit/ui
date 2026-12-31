<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { read, type Channel } from '../internal/channel.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { clampTo } from '../internal/rect.js';
	import { groupRows, inDataOrder, withMissing } from '../internal/series.js';
	import { swarm } from '../internal/swarm.js';
	import { SYMBOLS, symbolPath } from '../internal/symbol.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartBeeswarmProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		r = 4,
		symbol = 'auto',
		class: className = ''
	}: ChartBeeswarmProps<T> = $props();

	const ctx = useChartContext('Chart.Beeswarm');
	const pointState = getChartPoints();

	const source = $derived((data ?? ctx.data) as readonly T[]);
	const xChannel = $derived((x ?? ctx.x) as Channel<T, ChartValue> | undefined);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);

	// Categories on the y axis make horizontal swarms, as they make horizontal bars.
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
	// The arrows go from the lowest to the highest value of a category, then to the next category.
	const groups = $derived(
		withMissing(
			rows.map((s) => ({
				...s,
				points: [...s.points].sort((a, b) => placeOf(a) - placeOf(b) || valueOf(a) - valueOf(b))
			})),
			rows
		)
	);

	const band = $derived(horizontal ? ctx.yScale : ctx.xScale);
	const along = $derived(horizontal ? ctx.xScale : ctx.yScale);
	const size = $derived(2 * Math.max(r, 0));

	/** The position of each point. The points of all of the series of a category make one swarm. */
	const spots = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const swarms = new Map<number, [si: number, i: number, value: number][]>();
		groups.forEach((s, si) =>
			s.points.forEach((p, i) => {
				const place = placeOf(p);
				let members = swarms.get(place);
				if (!members) swarms.set(place, (members = []));
				members.push([si, i, clampTo(along, valueOf(p))]);
			})
		);
		const out = groups.map((): [x: number, y: number][] => []);
		for (const [place, members] of swarms) {
			members.sort((a, b) => a[2] - b[2]);
			const middle = band(place);
			swarm(
				members.map(([, , value]) => value),
				size,
				(band.bandwidth || 40) / 2
			).forEach((across, m) => {
				const [si, i, value] = members[m];
				out[si][i] = horizontal ? [value, middle + across] : [middle + across, value];
			});
		}
		return out;
	});

	const shapeOf = (si: number) => (symbol === 'auto' ? SYMBOLS[si % SYMBOLS.length] : symbol);

	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: own
			? () => ({
					x: inDataOrder(rows).map((p) => p.x),
					y: inDataOrder(rows).map((p) => p.y)
				})
			: undefined,
		anchor: (si, i) => spots[si][i],
		horizontal: () => horizontal,
		list: true,
		symbol: (si) => ({ name: shapeOf(si), d: symbolPath(shapeOf(si), 40) })
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	// The symbol is drawn at 0,0 and moved there: a stretched drawing keeps its center in place.
	const places = $derived(
		spots.map((s) =>
			s.map((spot) => {
				const [x, y] = spot.map(round);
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
	data-mark="beeswarm"
	data-orientation={horizontal ? 'horizontal' : 'vertical'}
	fill="currentColor"
>
	{#each groups as s, si (s.name)}
		{@const shape = shapeOf(si)}
		{@const d = symbolPath(shape, (Math.PI * size ** 2) / 4)}
		<g
			role="group"
			aria-label={s.name || undefined}
			data-series={s.name || undefined}
			data-symbol={shape}
		>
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
