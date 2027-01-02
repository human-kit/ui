<script lang="ts" generics="T">
	import Series from '#series';
	import { arcDistance, arcPath, polar } from '../internal/arc.js';
	import { read, type Channel } from '../internal/channel.js';
	import { dev } from '../../internal/environment.js';
	import { shareFormat } from '../internal/number.js';
	import { round } from '../internal/path.js';
	import { pointRenderer } from '../internal/points.svelte.js';
	import { groupRows } from '../internal/series.js';
	import { textWidth } from '../internal/text-width.js';
	import {
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartArcProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		inner = 0,
		labels = false,
		class: className = ''
	}: ChartArcProps<T> = $props();

	const ctx = useChartContext('Chart.Arc');

	// One series, in the order of the data. A negative value has no angle, thus it is not a slice:
	// only the data table shows it.
	const groups = $derived.by(() => {
		const out = groupRows(
			(data ?? ctx.data) as readonly T[],
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			(y ?? ctx.y) as Channel<T, ChartValue> | undefined,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
		const [first] = out;
		if (!first) return out;
		const { points } = first;
		first.points = points.filter((p) => +p.y >= 0);
		return Object.assign([first], {
			missing: [
				...points.filter((p) => +p.y < 0),
				...out.missing!.filter((p) => p.series === first.name)
			]
		});
	});

	// The warning is for development: a build for production has no effect for it.
	if (dev) {
		$effect(() => {
			const rows = (data ?? ctx.data) as readonly T[];
			const channel = (y ?? ctx.y) as Channel<T, ChartValue> | undefined;
			if (channel && rows.some((row, i) => Number(read(channel, row, i)) < 0)) {
				console.warn('Chart.Arc: a negative value has no slice.');
			}
		});
	}

	const percent = $derived(shareFormat(ctx.locale, 1));
	const slices = $derived(groups[0]?.points ?? []);
	const total = $derived(slices.reduce((sum, p) => sum + +p.y, 0));

	// The start and the end angle of each slice. The first slice starts at the top, and the slices
	// go clockwise. When the total is 0, all of the slices have no angle.
	const angles = $derived.by(() => {
		let end = 0;
		return slices.map((p): [number, number] => [
			end,
			(end += total && (+p.y / total) * 2 * Math.PI)
		]);
	});

	// The circle is in the middle of the plot, and it fills its smaller side.
	const cx = $derived((ctx.margin.left + ctx.width - ctx.margin.right) / 2);
	const cy = $derived((ctx.margin.top + ctx.height - ctx.margin.bottom) / 2);
	const r1 = $derived(Math.max(0, Math.min(cx - ctx.margin.left, cy - ctx.margin.top)));
	const r0 = $derived(r1 * Math.min(Math.max(inner, 0), 1));
	// The radius of the middle of a slice: the tooltip points there, and a label goes there.
	const mid = $derived(r0 ? (r0 + r1) / 2 : r1 * 0.6);

	/** The middle of a slice, from the center of the circle. */
	const middle = (i: number) => polar(mid, (angles[i][0] + angles[i][1]) / 2);

	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		anchor(_, i) {
			const [px, py] = middle(i);
			return [cx + px, cy + py];
		},
		distance: (_, i, px, py) => arcDistance(r0, r1, ...angles[i], px - cx, py - cy),
		share: (p) => (total && +p.y >= 0 ? percent(+p.y / total) : '')
	});
	$effect(() => registration.unregister);
	ctx.keepShape();
	const points = pointRenderer(
		ctx,
		registration.id,
		() => groups as ChartSeries[],
		() => {
			const paths = angles.map((angle) => arcPath(r0, r1, ...angle));
			return {
				tag: 'path',
				shape: (i) => ({ d: paths[i], 'data-category': slices[i].x })
			};
		}
	);

	/** The text of the label of a point. */
	const labelText = (p: ChartPoint<T>) =>
		typeof labels === 'function' ? labels(p) : ctx.formatY(ctx.toY(p.y));

	let labelsGroup: SVGGElement;
	// The size of each label, from the last measure. Until then, all of the labels show.
	let sizes = $state.raw<[number, number][]>([]);
	$effect(() => {
		void groups;
		if (!labels) return;
		const next = [...labelsGroup.querySelectorAll<SVGTextElement>('text')].map(
			(text): [number, number] => {
				const box = text.getBBox();
				return [box.width, box.height];
			}
		);
		if (`${next}` !== `${sizes}`) {
			sizes = next;
		}
	});

	/**
	 * Whether a label fits in its slice: its width in the chord at the middle radius, and its
	 * height in the width of the ring.
	 */
	function fits(i: number) {
		// Until the measure, and on a server, a guess: a label that does not fit must not show there.
		const size = sizes[i] ?? [textWidth(labelText(slices[i])), 14];
		const chord = 2 * mid * Math.sin(Math.min(angles[i][1] - angles[i][0], Math.PI) / 2);
		return size[0] + 4 <= chord && size[1] <= r1 - r0;
	}
</script>

<g class={className} data-mark="arc" transform="translate({round(cx)},{round(cy)})">
	{#each groups as s, si (s.name)}
		<Series name={s.name} index={si} {points} />
	{/each}
	{#if labels}
		<!-- The names of the slices already say their values: the labels are for the eye only. -->
		<g
			{@attach (node: SVGGElement) => {
				labelsGroup = node;
			}}
			aria-hidden="true"
			data-arc-labels=""
			text-anchor="middle"
		>
			{#each slices as p, i (i)}
				{@const [lx, ly] = middle(i)}
				<text
					x={lx}
					y={ly}
					style:transform-origin={ctx.origin(lx, ly)}
					dy="0.32em"
					data-category={String(p.x)}
					data-arc-label=""
					visibility={fits(i) ? undefined : 'hidden'}
				>
					{labelText(p)}
				</text>
			{/each}
		</g>
	{/if}
</g>
