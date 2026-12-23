<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { dev } from '../../internal/environment.js';
	import { arcDistance, arcPath, polar } from '../internal/arc.js';
	import { read, type Channel } from '../internal/channel.js';
	import { circlePath, fraction, namedCircle, plotCircle } from '../internal/circle.js';
	import { createLabelWidths } from '../internal/label-size.svelte.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { groupRows, inDataOrder, withMissing } from '../internal/series.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartPolarAreaProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		grid = true,
		labels = true,
		class: className = ''
	}: ChartPolarAreaProps<T> = $props();

	const ctx = useChartContext('Chart.PolarArea');
	const pointState = getChartPointState();

	const source = $derived((data ?? ctx.data) as readonly T[]);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);

	// A negative value has no area, thus it is not in the chart. The domains come from these points.
	const rows = $derived.by(() => {
		const out = groupRows(
			source,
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
		if (dev && yChannel && source.some((row, i) => Number(read(yChannel, row, i)) < 0)) {
			console.warn('Chart.PolarArea: a negative value has no area.');
		}
	});

	/** The start and the end of each point in its category: the series are one on the other. */
	const stacks = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const sums = new Map<ChartValue, number>();
		const ends = new Map(
			rows.map((s) => [
				s.name,
				new Map(
					s.points.map((p) => {
						const start = sums.get(p.x) ?? 0;
						sums.set(p.x, start + +p.y);
						return [p, [start, start + +p.y] as const];
					})
				)
			])
		);
		return { ends, tops: [...sums.values()] };
	});

	// The points of a series in the order of the categories, thus the arrows go around the circle.
	const groups = $derived(
		withMissing(
			rows.map((s) => ({
				...s,
				points: [...s.points].sort((a, b) => ctx.toX(a.x) - ctx.toX(b.x))
			})),
			rows
		)
	);

	const axes = $derived(ctx.xScale.kind === 'band' ? ctx.xScale.ticks() : []);
	const step = $derived((2 * Math.PI) / Math.max(axes.length, 1));
	let labelsGroup: SVGGElement | null = $state(null);
	const labelWidths = createLabelWidths(
		() => labelsGroup,
		() => axes.map((index) => ctx.formatX(index))
	);
	// A long name takes room from the circle.
	const circle = $derived(
		namedCircle(
			plotCircle(ctx, labels ? 24 : 0),
			ctx.width,
			10,
			axes.map((index) => (index + 0.5) * step),
			labelWidths()
		)
	);
	// The area shows the value, thus the radius is a square root. An area starts at zero.
	const top = $derived(Math.max(...ctx.yScale.domain, 0));
	const radius = (value: number) => circle.r * Math.sqrt(fraction([0, top], value));

	const slices = $derived(
		groups.map((s) =>
			s.points.map((p) => {
				const [from, to] = stacks.ends.get(s.name)!.get(p)!;
				const start = ctx.toX(p.x) * step;
				return { r0: radius(from), r1: radius(to), a0: start, a1: start + step };
			})
		)
	);

	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		// The tops of the stacks can be above each value of the data.
		extent: () => ({ x: own ? inDataOrder(rows).map((p) => p.x) : [], y: stacks.tops }),
		anchor(si, i) {
			const { r0, r1, a0, a1 } = slices[si][i];
			const [px, py] = polar((r0 + r1) / 2, (a0 + a1) / 2);
			return [circle.cx + px, circle.cy + py];
		},
		distance(si, i, px, py) {
			const { r0, r1, a0, a1 } = slices[si][i];
			return arcDistance(r0, r1, a0, a1, px - circle.cx, py - circle.cy);
		}
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	const paths = $derived(slices.map((s) => s.map(({ r0, r1, a0, a1 }) => arcPath(r0, r1, a0, a1))));
	const extras = $derived(
		groups.map((s) => s.points.map((p) => ({ category: ctx.formatX(ctx.toX(p.x)) })))
	);
	const rings = $derived(
		grid
			? ctx.yScale
					.ticks(4)
					.filter((tick) => tick > 0)
					.map((tick) => circlePath(0, 0, radius(tick)))
			: []
	);
	/** The end of a label that is next to the circle: text at the right side starts there. */
	function side(angle: number) {
		const [px] = polar(100, angle);
		return Math.abs(px) < 1 ? 'middle' : px > 0 ? 'start' : 'end';
	}
</script>

<g
	class={className}
	data-mark="polar-area"
	transform="translate({round(circle.cx)},{round(circle.cy)})"
	fill="currentColor"
>
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					pointState.label(registration.id, p as ChartPoint),
					paths[si][i],
					extras[si][i]
				)}
			{/each}
		</g>
	{/each}
	<!-- The names of the points already have the categories and the values. -->
	{#if grid}
		<g aria-hidden="true" data-polar-grid="" fill="none" stroke="currentColor">
			{#each rings as d, i (i)}<path {d} data-ring="" />{/each}
		</g>
	{/if}
	{#if labels}
		<g bind:this={labelsGroup} aria-hidden="true" data-polar-labels="" direction="ltr">
			{#each axes as index (index)}
				{@const angle = (index + 0.5) * step}
				{@const [lx, ly] = polar(circle.r + 10, angle)}
				<text
					x={lx}
					y={ly}
					dy="0.32em"
					text-anchor={side(angle)}
					visibility={circle.fits[index] ? undefined : 'hidden'}>{ctx.formatX(index)}</text
				>
			{/each}
		</g>
	{/if}
</g>
