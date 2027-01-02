<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { dev } from '../../internal/environment.js';
	import { arcDistance, arcPath, polar } from '../internal/arc.js';
	import type { Channel } from '../internal/channel.js';
	import { fraction, plotCircle } from '../internal/circle.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { groupRows, withMissing } from '../internal/series.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartRadialBarProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		inner = 0.4,
		start = 0,
		end = 270,
		padding = 0.2,
		labels = true,
		class: className = ''
	}: ChartRadialBarProps<T> = $props();

	const ctx = useChartContext('Chart.RadialBar');
	const pointState = getChartPoints();

	// One series, in the order of the data: the first bar is the outer one.
	const source = $derived(
		groupRows(
			(data ?? ctx.data) as readonly T[],
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			(y ?? ctx.y) as Channel<T, ChartValue> | undefined,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		)
	);
	const rows = $derived(source.slice(0, 1));
	// A bar for a negative value goes from zero to the other side, thus it needs a domain that goes
	// below zero. Without one it has no length: nobody sees it, and the keyboard must not stop on it.
	// The data table keeps the row.
	const belowZero = $derived(Math.min(...ctx.yScale.domain) < 0);
	const hasBar = (p: ChartPoint<T>) => belowZero || ctx.toY(p.y) >= 0;
	const hidden = $derived(rows.flatMap((s) => s.points.filter((p) => !hasBar(p))));
	const groups = $derived.by(() => {
		const out = rows.map((s) => ({ ...s, points: s.points.filter(hasBar) }));
		const { missing = [] } = withMissing(out, source, true);
		return Object.assign(out, { missing: [...missing, ...hidden] });
	});
	const points = $derived(groups[0]?.points ?? []);

	$effect(() => {
		if (dev && hidden.length) {
			console.warn(
				'Chart.RadialBar: a negative value has no bar. Give the y scale a domain that goes below zero.'
			);
		}
	});

	const circle = $derived(plotCircle(ctx));
	const RADIANS = Math.PI / 180;
	const from = $derived(start * RADIANS);
	const sweep = $derived(Math.min(Math.max(end - start, 0), 360) * RADIANS);
	const hole = $derived(circle.r * Math.min(Math.max(inner, 0), 1));
	const step = $derived((circle.r - hole) / Math.max(points.length, 1));

	/** The two radii of a bar. */
	const radii = (i: number): [number, number] => {
		const outer = circle.r - step * i;
		return [outer - step * (1 - Math.min(Math.max(padding, 0), 1)), outer];
	};
	/** The angle of a value. A bar starts at zero, or at the end of the domain near zero. */
	const angleOf = (value: number) => from + sweep * fraction(ctx.yScale.domain, value);
	const angles = $derived(
		points.map((p): [number, number] => {
			const ends = [angleOf(0), angleOf(ctx.toY(p.y))];
			return [Math.min(...ends), Math.max(...ends)];
		})
	);

	// A mark with data or channels of its own adds its values to the domains.
	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		// All of the values, not only the ones with a bar: the domain decides which ones have a bar.
		extent: own
			? () => {
					const all = rows.flatMap((s) => s.points);
					return { x: all.map((p) => p.x), y: all.map((p) => p.y) };
				}
			: undefined,
		anchor(_, i) {
			const [r0, r1] = radii(i);
			const [px, py] = polar((r0 + r1) / 2, (angles[i][0] + angles[i][1]) / 2);
			return [circle.cx + px, circle.cy + py];
		},
		// All of the ring of a bar is under the pointer: a small value has a small bar.
		distance: (_, i, px, py) =>
			arcDistance(...radii(i), 0, 2 * Math.PI, px - circle.cx, py - circle.cy)
	});
	$effect(() => registration.unregister);
	ctx.keepShape();
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	const paths = $derived(points.map((_, i) => arcPath(...radii(i), ...angles[i])));
	const tracks = $derived(points.map((_, i) => arcPath(...radii(i), from, from + sweep)).join(''));
</script>

<g
	class={className}
	data-mark="radial-bar"
	transform="translate({round(circle.cx)},{round(circle.cy)})"
	fill="currentColor"
>
	<path d={tracks} aria-hidden="true" data-track="" />
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					pointState.label(registration.id, p as ChartPoint),
					paths[i],
					{ category: String(p.x) }
				)}
			{/each}
		</g>
	{/each}
	{#if labels}
		<!-- A name is before the start of its bar. The names of the bars already have it. -->
		<g aria-hidden="true" data-radial-labels="" direction="ltr" text-anchor="end">
			{#each points as p, i (p.key)}
				{@const [lx, ly] = polar((radii(i)[0] + radii(i)[1]) / 2, from)}
				<text
					x={round(lx - 8)}
					y={ly}
					style:transform-origin={ctx.origin(round(lx - 8), ly)}
					dy="0.32em"
					data-category={String(p.x)}
				>
					{ctx.formatX(ctx.toX(p.x))}
				</text>
			{/each}
		</g>
	{/if}
</g>
