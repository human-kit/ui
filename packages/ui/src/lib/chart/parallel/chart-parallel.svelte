<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { clampTo } from '../internal/rect.js';
	import { uniqueKeys, withMissing } from '../internal/series.js';
	import { numberFormatter, pointName, pointRows, pointTable } from '../internal/texts.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartMissing,
		type ChartPoint,
		type ChartSeries,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import { extent } from '../scales/color.js';
	import { nice, scaleLinear } from '../scales/linear.js';
	import type { ChartParallelProps } from '../types.js';

	let {
		data,
		dimensions,
		series,
		key,
		name = '',
		label,
		class: className = ''
	}: ChartParallelProps<T> = $props();

	const ctx = useChartContext('Chart.Parallel');
	const pointState = getChartPoints();

	const valuesOf = (row: T, i: number) =>
		dimensions.map(({ value }) => {
			const v = read(value, row, i);
			return typeof v === 'number' && Number.isFinite(v) ? v : null;
		});

	// One line for each row with a value or more. A dimension without a value is a gap.
	const groups = $derived.by(() => {
		const [sc, kc] = [series ?? ctx.series, key ?? ctx.key] as [
			Channel<T, string> | undefined,
			Channel<T, ChartValue> | undefined
		];
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const out = new Map<string, { values: (number | null)[][]; series: ChartSeries<T> }>();
		const missing: ChartMissing[] = [];
		data.forEach((datum, index) => {
			const values = valuesOf(datum, index);
			const group = sc ? String(read(sc, datum, index) ?? '') : name;
			if (values.every((v) => v === null)) {
				missing.push({ datum, index, series: group, x: null, y: null });
				return;
			}
			let found = out.get(group);
			if (!found) {
				found = { values: [], series: { name: group, points: [], breaks: [] } };
				out.set(group, found);
			}
			found.values.push(values);
			// A line has no x value of its own. Its place in the series is there, for the keyboard.
			found.series.points.push({
				datum,
				index,
				key: kc ? (read(kc, datum, index)?.valueOf() as string | number) : index,
				series: group,
				x: found.series.points.length,
				y: values.find((v) => v !== null)!
			});
		});
		for (const group of out.values()) uniqueKeys(group.series.points);
		return Object.assign([...out.values()], { missing });
	});

	// The names of the dimensions are above the axes, and the ends of the domains at the two ends.
	const reservation = ctx.reserve({ top: 40, bottom: 24 });
	$effect(() => reservation.unregister);

	/** The axes: the place of each one, its scale and the format of its values. */
	const axes = $derived.by(() => {
		const { left, right, top, bottom } = ctx.margin;
		const width = Math.max(0, ctx.width - left - right);
		const range = [Math.max(top, ctx.height - bottom), top] as const;
		return dimensions.map((dimension, i) => {
			const domain =
				dimension.domain ??
				nice(extent(groups.flatMap((g) => g.values.map((values) => values[i] ?? NaN))), 5);
			return {
				x: left + (dimensions.length > 1 ? (width * i) / (dimensions.length - 1) : width / 2),
				scale: scaleLinear(domain, range),
				format: numberFormatter(dimension.format, ctx.locale)
			};
		});
	});

	/** The parts of each line, without its gaps: lists of positions. */
	const lines = $derived(
		groups.map((g) =>
			g.values.map((values) => {
				const parts: [number, number][][] = [];
				values.forEach((value, i) => {
					if (value === null) return;
					const position: [number, number] = [axes[i].x, clampTo(axes[i].scale, value)];
					if (i && values[i - 1] !== null) parts.at(-1)!.push(position);
					else parts.push([position]);
				});
				// A value between two gaps is a short line, or the user does not see it.
				return parts.map((part) =>
					part.length > 1
						? part
						: ([
								[part[0][0] - 4, part[0][1]],
								[part[0][0] + 4, part[0][1]]
							] as [number, number][])
				);
			})
		)
	);

	const keyText = (datum: T, index: number) => (label ? label(datum) : `${index + 1}`);
	/** The texts of a line. In the table, a dimension without a value has an empty cell. */
	const texts = (gi: number, i: number, all = false): ChartTexts => {
		const { datum, index } = groups[gi].series.points[i];
		return {
			key: keyText(datum, index),
			values: groups[gi].values[i].flatMap((value, d): [string, string][] =>
				value === null && !all
					? []
					: [[dimensions[d].label, value === null ? '' : axes[d].format(value)]]
			)
		};
	};

	const registration = untrack(() =>
		ctx.register({
			read: () => groups.map((g) => g.series as ChartSeries),
			anchor(gi, i) {
				const parts = lines[gi][i];
				const [x, y] = parts[Math.floor(parts.length / 2)][0];
				return [x, y, texts(gi, i)];
			},
			distance(gi, i, px, py) {
				let nearest = Infinity;
				for (const part of lines[gi][i]) {
					for (let p = 1; p < part.length; p++) {
						const [[x0, y0], [x1, y1]] = [part[p - 1], part[p]];
						const [dx, dy] = [x1 - x0, y1 - y0];
						const along = ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1);
						const t = Math.min(Math.max(along, 0), 1);
						nearest = Math.min(nearest, (px - x0 - t * dx) ** 2 + (py - y0 - t * dy) ** 2);
					}
				}
				return nearest;
			},
			table: (rowHeader) =>
				pointTable(
					pointRows(
						withMissing(
							groups.map((g) => g.series),
							groups
						),
						(gi, i) => texts(gi, i, true),
						({ datum, index }) => ({
							key: keyText(datum as T, index),
							values: dimensions.map((d): [string, string] => [d.label, ''])
						})
					),
					rowHeader ?? 'name',
					channelName(series ?? ctx.series, 'series')
				)
		})
	);
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	const names = $derived(
		groups.map((g, gi) =>
			g.series.points.map((p, i) => pointName(ctx, p as ChartPoint, texts(gi, i)))
		)
	);
	const paths = $derived(
		lines.map((g) =>
			g.map((parts) =>
				parts
					.map((part) => `M${part.map(([x, y]) => `${round(x)},${round(y)}`).join('L')}`)
					.join('')
			)
		)
	);
	/** The texts at the ends of the plot do not go out of it. */
	const side = (i: number) =>
		dimensions.length < 2 || (i && i < dimensions.length - 1) ? 'middle' : i ? 'end' : 'start';
</script>

<g class={className} data-mark="parallel" fill="none" stroke="currentColor">
	{#each groups as g, gi (g.series.name)}
		<g
			role="group"
			aria-label={g.series.name || undefined}
			data-series={g.series.name || undefined}
		>
			{#each g.series.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${gi}-${i}`,
					p as ChartPoint,
					names[gi][i],
					paths[gi][i]
				)}
			{/each}
		</g>
	{/each}
	<!-- The names of the lines already have the dimensions and the values. -->
	<g aria-hidden="true" data-parallel-axes="" direction="ltr">
		{#each axes as { x, scale, format }, i (i)}
			{@const [low, high] = scale.domain}
			<path d="M{round(x)},{round(scale.range[0])}V{round(scale.range[1])}" data-parallel-axis="" />
			<g fill="currentColor" stroke="none" text-anchor={side(i)}>
				<text
					x={round(x)}
					y={round(scale.range[1] - 24)}
					style:transform-origin={ctx.origin(round(x), round(scale.range[1] - 24))}
					data-parallel-label=""
				>
					{dimensions[i].label}
				</text>
				<text
					x={round(x)}
					y={round(scale.range[1] - 8)}
					style:transform-origin={ctx.origin(round(x), round(scale.range[1] - 8))}
					data-parallel-tick=""
				>
					{format(high)}
				</text>
				<text
					x={round(x)}
					y={round(scale.range[0] + 16)}
					style:transform-origin={ctx.origin(round(x), round(scale.range[0] + 16))}
					data-parallel-tick=""
				>
					{format(low)}
				</text>
			</g>
		{/each}
	</g>
</g>
