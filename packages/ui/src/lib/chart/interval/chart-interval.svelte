<script lang="ts" generics="T">
	import { browser } from '../../internal/environment.js';
	import { read, type Channel } from '../internal/channel.js';
	import { layout, layoutAreaPath, round, placed } from '../internal/path.js';
	import { clampTo } from '../internal/rect.js';
	import { groupRows, inDataOrder, stackKey } from '../internal/series.js';
	import { toNumber } from '../internal/texts.js';
	import { useChartContext, type ChartPoint, type ChartValue } from '../root/context.js';
	import type { ChartIntervalProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		low,
		high,
		label,
		name,
		shape = 'bar',
		cap = 8,
		class: className = ''
	}: ChartIntervalProps<T> = $props();

	const ctx = useChartContext('Chart.Interval');

	const ends = (datum: T, index: number): [number, number] => {
		const a = toNumber(read(low, datum, index));
		const b = toNumber(read(high, datum, index));
		return [Math.min(a, b), Math.max(a, b)];
	};

	// Categories on the y axis make horizontal intervals, as they make horizontal bars.
	const horizontal = $derived.by(() => {
		const channel = (y ?? ctx.y) as Channel<T, ChartValue> | undefined;
		return !!channel && data.some((row, i) => typeof read(channel, row, i) === 'string');
	});

	// The place of an interval is its category or its x value. A row without its two ends is a gap.
	const groups = $derived(
		groupRows(
			data,
			(horizontal ? (y ?? ctx.y) : (x ?? ctx.x)) as Channel<T, ChartValue> | undefined,
			(row, i) => (Number.isFinite(ends(row, i)[0] + ends(row, i)[1]) ? ends(row, i)[0] : null),
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name
		).map((group) => ({
			...group,
			ends: group.points.map((p) => ends(p.datum, p.index))
		}))
	);

	const placeOf = (p: ChartPoint) => (horizontal ? p.y : p.x);
	const format = (value: number) => (horizontal ? ctx.formatX(value) : ctx.formatY(value));

	// The interval of each point, by its series and its place.
	const lookup = $derived(
		new Map(
			groups.flatMap((g) =>
				g.points.map((p, i) => [`${g.name}\n${stackKey(p.x)}`, g.ends[i]] as const)
			)
		)
	);
	function note(p: ChartPoint): [string, string][] {
		const place = stackKey(placeOf(p));
		// Intervals without a series belong to the points of all of the series.
		const found = lookup.get(`${p.series}\n${place}`) ?? lookup.get(`\n${place}`);
		return found ? [[label, found.map(format).join(' – ')]] : [];
	}

	const extent = () => {
		const places = inDataOrder(groups).map((p) => p.x);
		const values = groups.flatMap((g) => g.ends.flat());
		return horizontal ? { x: values, y: places } : { x: places, y: values };
	};
	// Before it registers: only a mark before it needs a second render of a server.
	if (!browser) ctx.server?.note();
	const registration = ctx.register({ read: () => [], anchor: () => [0, 0], extent, note });
	$effect(() => registration.unregister);
	// A rule adds its text to the names of the points. Without a text of its own, it is not in the
	// description of the plot.
	const unregister = ctx.rule({
		id: '',
		get label() {
			return label;
		},
		text: '',
		extent: () => ({}),
		note: (p) => note(p).flat().join(' ')
	});
	$effect(() => unregister);

	const across = $derived(horizontal ? ctx.yScale : ctx.xScale);
	const along = $derived(horizontal ? ctx.xScale : ctx.yScale);
	const position = (value: ChartValue) => across(horizontal ? ctx.toY(value) : ctx.toX(value));
	const clamp = (value: number) => clampTo(along, value);

	/**
	 * The middle of the bar of each series and place in the other marks: the bars of a group are not
	 * in the middle of the band. A place without a bar uses the scale.
	 */
	const centers = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const out = new Map<string, number>();
		if (shape !== 'bar' || !across.bandwidth) return out;
		for (const mark of ctx.marks) {
			mark.read().forEach((s, si) =>
				s.points.forEach((p, i) => {
					const id = `${p.series}\n${stackKey(placeOf(p))}`;
					if (!out.has(id)) out.set(id, mark.anchor(si, i)[horizontal ? 1 : 0]);
				})
			);
		}
		return out;
	});

	const paths = $derived(
		groups.map((g) => {
			if (shape === 'area') {
				const side = (end: 0 | 1) =>
					layout(g.points.length, (i) => {
						const at = [position(g.points[i].x), clamp(g.ends[i][end])] as [number, number];
						return horizontal ? [at[1], at[0]] : at;
					});
				return layoutAreaPath(side(1), side(0), g.breaks);
			}
			let d = '';
			g.points.forEach((p, i) => {
				const c = centers.get(`${g.name}\n${stackKey(p.x)}`) ?? position(p.x);
				const [a, b] = g.ends[i].map(clamp);
				if (!Number.isFinite(a + b + c)) return;
				const [c0, c1, mid] = [c - cap / 2, c + cap / 2, c].map(round);
				const [from, to] = [round(a), round(b)];
				d += horizontal
					? `M${from},${c0}V${c1}M${from},${mid}H${to}M${to},${c0}V${c1}`
					: `M${c0},${from}H${c1}M${mid},${from}V${to}M${c0},${to}H${c1}`;
			});
			return d;
		})
	);
</script>

<!--
	An interval belongs to a point of a different mark: it takes no focus, and it is hidden from
	assistive technology. The names of the points, the tooltip and the data table give its values.
-->
<g class={className} data-mark="interval" data-shape={shape} aria-hidden="true">
	{#each groups as group, i (group.name)}
		<g data-series={group.name || undefined}>
			<path
				d={placed(paths[i])}
				fill={shape === 'area' ? 'currentColor' : 'none'}
				stroke={shape === 'area' ? 'none' : 'currentColor'}
				data-interval=""
			/>
		</g>
	{/each}
</g>
