<script lang="ts" generics="T">
	import { arcDistance, arcPath, polar } from '../internal/arc.js';
	import { channelName, read } from '../internal/channel.js';
	import { chordLayout, type ChordEnd } from '../internal/chord.js';
	import { namedCircle, plotCircle } from '../internal/circle.js';
	import type { FlowRow } from '../internal/flow.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { uniqueKeys } from '../internal/series.js';
	import { hasModifier } from '../internal/navigation.js';
	import { createLabelWidths } from '../internal/label-size.svelte.js';
	import { numberFormatter, pointName } from '../internal/texts.js';
	import { FLOW_WORDS, useWords } from '../internal/words.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartTexts
	} from '../root/context.js';
	import type { ChartChordProps } from '../types.js';

	let {
		data,
		source,
		target,
		value,
		key,
		valueLabel = '',
		valueLabels,
		valueFormat,
		nodeWidth = 12,
		padding = 6,
		labels = true,
		class: className = ''
	}: ChartChordProps<T> = $props();

	const ctx = useChartContext('Chart.Chord');
	const pointState = getChartPoints();

	const rows = $derived.by(() => {
		const rows: FlowRow[] = [];
		data.forEach((row, index) => {
			const [from, to] = [read(source, row, index), read(target, row, index)];
			const amount = read(value, row, index);
			if (from == null || to == null || typeof amount !== 'number') return;
			if (!Number.isFinite(amount) || amount <= 0) return;
			rows.push({ index, source: String(from), target: String(to), value: amount });
		});
		return rows;
	});

	const middle = ([start, end]: ChordEnd) => (start + end) / 2;

	// A long name takes room from the circle.
	let labelsGroup: SVGGElement | null = $state(null);
	const labelWidths = createLabelWidths(
		() => labelsGroup,
		// Not the nodes: they change with the radius, which comes from these widths.
		() => [rows, labels],
		() =>
			labels
				? chordLayout(rows, 0).nodes.map((node) =>
						typeof labels === 'function'
							? labels({ name: node.name, out: node.out, in: node.in })
							: node.name
					)
				: []
	);
	const room = $derived(plotCircle(ctx, labels ? 28 : 0));
	// The gap between two nodes is in pixels, thus the angles of the names depend on the radius.
	const named = (r: number) => {
		const { nodes } = chordLayout(rows, r ? padding / r : 0);
		const angles = nodes.map(({ start, end }) => middle([start, end]));
		return namedCircle(room, ctx.width, 8, angles, labelWidths(), 8);
	};
	// The second pass has the angles of the radius of the first one.
	const circle = $derived(named(named(room.r).r));
	const inner = $derived(Math.max(circle.r - Math.max(nodeWidth, 0), 0));
	const chords = $derived(chordLayout(rows, circle.r ? padding / circle.r : 0));

	// The nodes first, clockwise from the top, then the links in the order of their first node. The
	// keyboard and the table use this order.
	const count = $derived(chords.nodes.length);
	const linkOrder = $derived(chords.nodes.flatMap((node) => node.outgoing));
	const linkPlace = $derived(new Map(linkOrder.map((link, i) => [link, count + i])));

	const points = $derived.by(() => {
		const nodes = chords.nodes.map((node): ChartPoint => {
			const { name, out, in: into, outgoing, incoming } = node;
			// A node has no row of its own: its row is the first link that it is in.
			const { index } = chords.links[outgoing[0] ?? incoming[0]];
			return {
				datum: data[index],
				index,
				key: `node ${name}`,
				series: '',
				x: name,
				y: out + into
			};
		});
		const links = linkOrder.map((i): ChartPoint => {
			const { index, source: from, value: y } = chords.links[i];
			const id = key ? (read(key, data[index], index)?.valueOf() as string | number) : index;
			return { datum: data[index], index, key: id, series: '', x: chords.nodes[from].name, y };
		});
		uniqueKeys(links);
		return [...nodes, ...links];
	});

	const format = $derived(numberFormatter(valueFormat, ctx.locale));
	const words = useWords(ctx, FLOW_WORDS, () => valueLabels);
	const labelsOfNode = $derived(words());
	function texts(i: number): ChartTexts {
		const link = chords.links[linkOrder[i - count]];
		if (link) {
			const [from, to] = [chords.nodes[link.source].name, chords.nodes[link.target].name];
			return { key: `${from} → ${to}`, values: [[valueLabel, format(link.value)]] };
		}
		const { name, out, in: into } = chords.nodes[i];
		return {
			key: name,
			values: [
				[labelsOfNode.out, format(out)],
				[labelsOfNode.in, format(into)]
			]
		};
	}

	/** A ribbon: an arc at each end, and two curves that bend to the center of the circle. */
	function ribbon(id: number) {
		const { from, to } = chords.links[id];
		const r = round(inner);
		// A link has the same length at its two ends, thus an end is never longer than half a circle.
		const end = ([, b]: ChordEnd) => `A${r},${r} 0 0 1 ${polar(r, b)}`;
		const start = polar(r, from[0]);
		return `M${start}${end(from)}Q0,0 ${polar(r, to[0])}${end(to)}Q0,0 ${start}Z`;
	}

	// The edges of the ribbons as short lines, for the pointer. Only a pointer in the plot reads it.
	const outlines = $derived(
		linkOrder.map((id) => {
			const { from, to } = chords.links[id];
			const curve = (a: number, b: number) => {
				const [[x0, y0], [x1, y1]] = [polar(inner, a), polar(inner, b)];
				return Array.from({ length: 13 }, (_, i) => {
					const [s, t] = [(1 - i / 12) ** 2, (i / 12) ** 2];
					return [s * x0 + t * x1, s * y0 + t * y1];
				});
			};
			const arc = ([a, b]: ChordEnd) =>
				Array.from({ length: 13 }, (_, i) => polar(inner, a + ((b - a) * i) / 12));
			return [...arc(from), ...curve(from[1], to[0]), ...arc(to), ...curve(to[1], from[0])];
		})
	);
	/** The square of the distance from a position to a ribbon, or 0 in it. */
	function ribbonDistance(outline: number[][], x: number, y: number) {
		let inside = false;
		let nearest = Infinity;
		outline.forEach(([x1, y1], i) => {
			const [x0, y0] = outline[(i || outline.length) - 1];
			const [dx, dy] = [x1 - x0, y1 - y0];
			if (y0 > y !== y1 > y && x < x0 + (dx * (y - y0)) / dy) inside = !inside;
			const t = ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1);
			const near = Math.min(Math.max(t, 0), 1);
			nearest = Math.min(nearest, (x0 + near * dx - x) ** 2 + (y0 + near * dy - y) ** 2);
		});
		return inside ? 0 : nearest;
	}

	const registration = ctx.register({
		read: () => (points.length ? [{ name: '', points, breaks: [] }] : []),
		anchor(_, i) {
			const { cx, cy, r } = circle;
			const link = chords.links[linkOrder[i - count]];
			if (!link) {
				const { start, end } = chords.nodes[i];
				const [x, y] = polar((inner + r) / 2, middle([start, end]));
				return [cx + x, cy + y, texts(i)];
			}
			// The middle of the curve between the middles of the two ends.
			const [a, b] = [polar(inner, middle(link.from)), polar(inner, middle(link.to))];
			return [cx + (a[0] + b[0]) / 4, cy + (a[1] + b[1]) / 4, texts(i)];
		},
		distance(_, i, px, py) {
			const [x, y] = [px - circle.cx, py - circle.cy];
			const node = chords.nodes[i];
			// Less than zero in the arc of the node: it comes before the ribbons.
			if (node) return arcDistance(inner, circle.r, node.start, node.end, x, y) || -1;
			if (Math.hypot(x, y) > inner) return Infinity;
			// A later ribbon is on top of the ones before it.
			return ribbonDistance(outlines[i - count], x, y) - i * 1e-6;
		},
		// One row per link: the source, the target and the amount. The nodes are in these rows.
		table: (rowHeader) => ({
			head: [
				rowHeader ?? channelName(source, 'source'),
				channelName(target, 'target'),
				valueLabel || channelName(value, 'value')
			],
			rows: linkOrder.map((id, i) => {
				const { source: from, target: to, value: amount } = chords.links[id];
				return {
					point: points[count + i],
					header: chords.nodes[from].name,
					cells: [[chords.nodes[to].name], [format(amount)]]
				};
			})
		})
	});
	$effect(() => registration.unregister);
	ctx.keepShape();
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const names = $derived(points.map((p, i) => pointName(ctx, p, texts(i))));
	const paths = $derived([
		...chords.nodes.map(({ start, end }) => arcPath(inner, circle.r, start, end)),
		...linkOrder.map(ribbon)
	]);

	/**
	 * The place that an arrow key goes to, or -1. The horizontal arrows go around the circle, or
	 * between the links that go out of one node. ArrowDown goes from a node to a link, and from a
	 * link to the node at its end. ArrowUp goes back to the node at its start.
	 */
	function next(i: number, arrow: string): number | null {
		const step = arrow === 'ArrowRight' ? 1 : arrow === 'ArrowLeft' ? -1 : 0;
		if (!step && arrow !== 'ArrowDown' && arrow !== 'ArrowUp') return null;
		const id = linkOrder[i - count];
		if (id === undefined) {
			if (step) return i + step < count ? i + step : -1;
			const { outgoing, incoming } = chords.nodes[i];
			return arrow === 'ArrowDown' ? linkPlace.get(outgoing[0] ?? incoming[0])! : -1;
		}
		const link = chords.links[id];
		if (!step) return arrow === 'ArrowDown' ? link.target : link.source;
		const siblings = chords.nodes[link.source].outgoing;
		return linkPlace.get(siblings[siblings.indexOf(id) + step]) ?? -1;
	}
	function onkeydown(event: KeyboardEvent) {
		const { id } = event.target as Element;
		const from = +id.slice(prefix.length);
		if (!id.startsWith(prefix) || !points[from] || hasModifier(event)) return;
		const to = next(from, event.key);
		if (to === null) return;
		event.preventDefault();
		event.stopPropagation();
		if (to >= 0) document.getElementById(prefix + to)?.focus();
	}
</script>

<!-- The arrows go around the circle and along the links. The nodes and the links take the focus. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<g
	class={className}
	data-mark="chord"
	fill="currentColor"
	transform="translate({round(circle.cx)},{round(circle.cy)})"
	{onkeydown}
>
	<g data-links="">
		{#each linkOrder as id, i (points[count + i].key)}
			{@const at = count + i}
			{@render point(pointState, prefix + at, points[at], names[at], paths[at], {
				category: chords.nodes[chords.links[id].source].name
			})}
		{/each}
	</g>
	<g data-nodes="">
		{#each chords.nodes as node, i (points[i].key)}
			{@render point(pointState, prefix + i, points[i], names[i], paths[i], {
				category: node.name
			})}
		{/each}
	</g>
	{#if labels}
		<!-- The names of the nodes already have these texts: the labels are for the eye only. A long press
			on the mark would select the word that is near it, and show the handles of the system. -->
		<g
			bind:this={labelsGroup}
			aria-hidden="true"
			data-node-labels=""
			direction="ltr"
			style="-webkit-user-select:none;user-select:none"
		>
			{#each chords.nodes as node, i (node.name)}
				{@const [x, y] = polar(circle.r + 8, middle([node.start, node.end]))}
				<text
					{x}
					{y}
					style:transform-origin={ctx.origin(x, y)}
					dy="0.32em"
					text-anchor={Math.abs(x) < 8 ? 'middle' : x > 0 ? 'start' : 'end'}
					data-category={node.name}
					visibility={circle.fits[i] ? undefined : 'hidden'}
				>
					{typeof labels === 'function'
						? labels({ name: node.name, out: node.out, in: node.in })
						: node.name}
				</text>
			{/each}
		</g>
	{/if}
</g>
