<script lang="ts" generics="T">
	import { dev } from '../../internal/environment.js';
	import { channelName, read } from '../internal/channel.js';
	import { flowGraph, flowLayout, type FlowRow } from '../internal/flow.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { rectDistance, rectPath } from '../internal/rect.js';
	import { uniqueKeys } from '../internal/series.js';
	import { hasModifier } from '../internal/navigation.js';
	import { numberFormatter, pointName } from '../internal/texts.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartTexts
	} from '../root/context.js';
	import type { ChartSankeyProps } from '../types.js';

	let {
		data,
		source,
		target,
		value,
		key,
		valueLabel = '',
		valueFormat,
		nodeWidth = 12,
		padding = 12,
		labels = true,
		class: className = ''
	}: ChartSankeyProps<T> = $props();

	const ctx = useChartContext('Chart.Sankey');
	const pointState = getChartPoints();

	const graph = $derived.by(() => {
		const rows: FlowRow[] = [];
		data.forEach((row, index) => {
			const [from, to] = [read(source, row, index), read(target, row, index)];
			const amount = read(value, row, index);
			if (from == null || to == null || typeof amount !== 'number') return;
			if (!Number.isFinite(amount) || amount <= 0) return;
			rows.push({ index, source: String(from), target: String(to), value: amount });
		});
		return flowGraph(rows);
	});
	$effect(() => {
		if (dev && graph.lost) {
			console.warn(
				`Chart.Sankey: ${graph.lost} links are not in the chart, because they make a loop.`
			);
		}
	});

	const flow = $derived.by(() => {
		const { left, right, top, bottom } = ctx.margin;
		return flowLayout(
			graph,
			{
				x: left,
				y: top,
				width: Math.max(0, ctx.width - left - right),
				height: Math.max(0, ctx.height - top - bottom)
			},
			Math.max(nodeWidth, 0),
			Math.max(padding, 0)
		);
	});

	// The nodes first, in the order of the columns and from the top down, then the links in the
	// order of the nodes that they start from. The keyboard and the table use this order.
	const nodeOrder = $derived(flow.layers.flat());
	const linkOrder = $derived(nodeOrder.flatMap((i) => flow.nodes[i].outgoing));
	const nodePlace = $derived(new Map(nodeOrder.map((node, i) => [node, i])));
	const linkPlace = $derived(new Map(linkOrder.map((link, i) => [link, nodeOrder.length + i])));

	const points = $derived.by(() => {
		const nodes = nodeOrder.map((i): ChartPoint => {
			const { name, value: y } = flow.nodes[i];
			// A node has no row of its own: its row is the first link that it is in.
			const { index } = flow.links[flow.nodes[i].outgoing[0] ?? flow.nodes[i].incoming[0]];
			return { datum: data[index], index, key: `node ${name}`, series: '', x: name, y };
		});
		const links = linkOrder.map((i): ChartPoint => {
			const { index, source: from, value: y } = flow.links[i];
			const id = key ? (read(key, data[index], index)?.valueOf() as string | number) : index;
			return { datum: data[index], index, key: id, series: '', x: flow.nodes[from].name, y };
		});
		uniqueKeys(links);
		return [...nodes, ...links];
	});

	const format = $derived(numberFormatter(valueFormat, ctx.locale));
	function texts(i: number): ChartTexts {
		const link = flow.links[linkOrder[i - nodeOrder.length]];
		if (link) {
			const [from, to] = [flow.nodes[link.source].name, flow.nodes[link.target].name];
			return { key: `${from} → ${to}`, values: [[valueLabel, format(link.value)]] };
		}
		const node = flow.nodes[nodeOrder[i]];
		return { key: node.name, values: [[valueLabel, format(node.value)]] };
	}

	/** The band of a link: two curves, and the lines at its two ends. */
	function band(id: number) {
		const link = flow.links[id];
		const from = flow.nodes[link.source];
		const [x0, x1] = [round(from.x + from.width), round(flow.nodes[link.target].x)];
		const middle = round((x0 + x1) / 2);
		const half = link.size / 2;
		const [a0, a1] = [round(link.y0 - half), round(link.y1 - half)];
		const [b0, b1] = [round(link.y0 + half), round(link.y1 + half)];
		return `M${x0},${a0}C${middle},${a0} ${middle},${a1} ${x1},${a1}V${b1}C${middle},${b1} ${middle},${b0} ${x0},${b0}Z`;
	}
	/** The middle of a band at a fraction of its length: the curve has its control points halfway. */
	function bandMiddle(id: number, t: number) {
		const { y0, y1 } = flow.links[id];
		return y0 + (y1 - y0) * t * t * (3 - 2 * t);
	}

	const registration = ctx.register({
		read: () => (points.length ? [{ name: '', points, breaks: [] }] : []),
		anchor(_, i) {
			const id = linkOrder[i - nodeOrder.length];
			if (id !== undefined) {
				const { source: from, target: to } = flow.links[id];
				const x = (flow.nodes[from].x + flow.nodes[from].width + flow.nodes[to].x) / 2;
				return [x, bandMiddle(id, 0.5), texts(i)];
			}
			const node = flow.nodes[nodeOrder[i]];
			return [node.x + node.width / 2, node.y, texts(i)];
		},
		distance(_, i, px, py) {
			const id = linkOrder[i - nodeOrder.length];
			// A node is before a band: near its edge, the pointer finds the node.
			if (id === undefined) return rectDistance(flow.nodes[nodeOrder[i]], px, py) - 1;
			const { source: from, target: to, size } = flow.links[id];
			const x0 = flow.nodes[from].x + flow.nodes[from].width;
			const x1 = flow.nodes[to].x;
			if (px < x0 || px > x1 || x1 <= x0) return Infinity;
			// The place on the curve with this x: x = 1.5t - 1.5t² + t³ is near enough to t to solve
			// it with a few steps of the method of Newton.
			const goal = (px - x0) / (x1 - x0);
			let t = goal;
			for (let n = 0; n < 4; n++) {
				t -= (1.5 * t - 1.5 * t * t + t * t * t - goal) / (1.5 - 3 * t + 3 * t * t);
			}
			const gap = Math.max(0, Math.abs(py - bandMiddle(id, t)) - size / 2) ** 2;
			// A link that skips a column goes under the links of the columns that it crosses. In a
			// place with more than one band, the band that is drawn last is on top, thus it is the
			// nearest one. A node is nearer than all of the bands.
			return gap || -(i + 1) / (points.length + 2);
		},
		// One row per link: the source, the target and the amount. The nodes are in these rows.
		table: (rowHeader) => ({
			head: [
				rowHeader ?? channelName(source, 'source'),
				channelName(target, 'target'),
				valueLabel || channelName(value, 'value')
			],
			rows: linkOrder.map((id, i) => {
				const { source: from, target: to, value: amount } = flow.links[id];
				return {
					point: points[nodeOrder.length + i],
					header: flow.nodes[from].name,
					cells: [[flow.nodes[to].name], [format(amount)]]
				};
			})
		})
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const names = $derived(points.map((p, i) => pointName(ctx, p, texts(i))));
	const paths = $derived([
		...nodeOrder.map((i) => rectPath(flow.nodes[i])),
		...linkOrder.map((id) => band(id))
	]);

	/**
	 * The place that an arrow key goes to, or -1. The horizontal arrows follow the flow: from a
	 * node to its largest link, and from a link to its node. The vertical arrows move in a column
	 * of nodes, or between the links of one node.
	 */
	function next(i: number, arrow: string): number | null {
		const side = arrow === 'ArrowRight' ? 1 : arrow === 'ArrowLeft' ? -1 : 0;
		const step = arrow === 'ArrowDown' ? 1 : arrow === 'ArrowUp' ? -1 : 0;
		if (!side && !step) return null;
		const id = linkOrder[i - nodeOrder.length];
		if (id !== undefined) {
			const link = flow.links[id];
			if (side) return nodePlace.get(side > 0 ? link.target : link.source)!;
			const siblings = flow.nodes[link.source].outgoing;
			return linkPlace.get(siblings[siblings.indexOf(id) + step]) ?? -1;
		}
		const node = flow.nodes[nodeOrder[i]];
		if (step) return flow.nodes[nodeOrder[i + step]]?.layer === node.layer ? i + step : -1;
		const links = side > 0 ? node.outgoing : node.incoming;
		if (!links.length) return -1;
		return linkPlace.get(
			links.reduce((best, link) =>
				flow.links[link].weight > flow.links[best].weight ? link : best
			)
		)!;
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

<!-- The arrows follow the flow. The nodes and the links are the focus targets. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<g class={className} data-mark="sankey" fill="currentColor" {onkeydown}>
	<!-- The links are first in the markup, thus the nodes are on top of them. -->
	<g data-links="">
		{#each linkOrder as id, i (points[nodeOrder.length + i].key)}
			{@const at = nodeOrder.length + i}
			{@render point(pointState, prefix + at, points[at], names[at], paths[at], {
				category: flow.nodes[flow.links[id].source].name
			})}
		{/each}
	</g>
	<g data-nodes="">
		{#each nodeOrder as node, i (points[i].key)}
			{@render point(pointState, prefix + i, points[i], names[i], paths[i], {
				category: flow.nodes[node].name
			})}
		{/each}
	</g>
	{#if labels}
		<!-- The names of the nodes already have these texts: the labels are for the eye only. A long press
			on the mark would select the word that is near it, and show the handles of the system. -->
		<g
			aria-hidden="true"
			data-node-labels=""
			direction="ltr"
			style="-webkit-user-select:none;user-select:none"
		>
			{#each nodeOrder as i (flow.nodes[i].name)}
				{@const node = flow.nodes[i]}
				<!-- In the last column, the text is before the node, thus it stays in the plot. -->
				{@const last = node.layer > 0 && node.layer === flow.layers.length - 1}
				{@const at = round(last ? node.x - 6 : node.x + node.width + 6)}
				<text
					x={at}
					y={round(node.y + node.height / 2)}
					style:transform-origin={ctx.origin(at, round(node.y + node.height / 2))}
					dy="0.32em"
					text-anchor={last ? 'end' : 'start'}
					data-category={node.name}
				>
					{typeof labels === 'function'
						? labels({ name: node.name, value: node.value })
						: node.name}
				</text>
			{/each}
		</g>
	{/if}
</g>
