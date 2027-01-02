<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { circlePath } from '../internal/circle.js';
	import { createLabelSize } from '../internal/label-size.svelte.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { createTree } from '../internal/tree.svelte.js';
	import { getChartPoints, useChartContext, type ChartPoint } from '../root/context.js';
	import type { ChartTreeProps } from '../types.js';

	let {
		orientation = 'horizontal',
		r = 4,
		labels = true,
		class: className = '',
		...channels
	}: ChartTreeProps<T> = $props();

	const ctx = useChartContext('Chart.Tree');
	const pointState = getChartPoints();
	const tree = createTree<T>(ctx, 'Chart.Tree', () => channels);

	const horizontal = $derived(orientation === 'horizontal');
	const levels = $derived(tree.nodes.reduce((most, node) => Math.max(most, node.depth), 0));

	/**
	 * The place of each node on the two axes of the tree. The nodes without children have the same
	 * space, and a parent is in the middle of its children. Thus two links do not cross.
	 */
	const places = $derived.by(() => {
		const across: number[] = [];
		let leaves = 0;
		tree.nodes.forEach((node, i) => {
			if (!node.children.length) across[i] = leaves++ + 0.5;
		});
		for (let i = tree.nodes.length - 1; i >= 0; i--) {
			const { children } = tree.nodes[i];
			if (children.length) across[i] = (across[children[0]] + across[children.at(-1)!]) / 2;
		}
		return across.map((at) => at / leaves);
	});

	const labelTexts = $derived(
		labels
			? tree.points.map((p, i) =>
					typeof labels === 'function' ? labels(p as ChartPoint<T>) : tree.nodes[i].name
				)
			: []
	);
	let labelsGroup: SVGGElement | null = $state.raw(null);
	const labelSize = createLabelSize(
		() => labelsGroup,
		() => labelTexts
	);

	/** The most of the width that the names of the last level take. The links need the rest. */
	const MOST = 0.4;
	/** The space from the center of a node to the end of its name, without the name. */
	const beside = $derived(r + 6);
	const longest = $derived(
		tree.nodes.reduce(
			(most, node, i) =>
				node.depth === levels ? Math.max(most, labelSize.width(labelTexts[i] ?? '')) : most,
			0
		)
	);
	/** The margin without names. */
	const EDGE = 8;
	// The names after the last level of a horizontal tree have their space in the right margin, as
	// the labels of an axis: a chart from a server then has them in place at each width.
	const namesIn = (left: number) =>
		labels && horizontal
			? Math.min(longest + beside, Math.max(0, ctx.width - left - EDGE) * MOST)
			: 0;
	const needs = (left: number) => ({ right: labels && horizontal ? namesIn(left) + EDGE : 0 });
	const reservation = untrack(() => ctx.reserve({}));
	$effect(() => reservation.unregister);
	$effect(() => reservation.update(needs(ctx.margin.left)));
	ctx.server?.need(needs);
	/** The part of the space of the names that the margin gives. The rest is in the plot. */
	const outside = $derived(
		Math.min(namesIn(ctx.margin.left), Math.max(0, ctx.margin.right - EDGE))
	);

	const spots = $derived.by(() => {
		const { left, right, top, bottom } = ctx.margin;
		const [width, height] = [ctx.width - left - right, ctx.height - top - bottom].map((size) =>
			Math.max(0, size)
		);
		const inset = Math.max(r, 0) + 2;
		// The names are after the last level of a horizontal tree, and around a vertical one.
		const [before, after] = !labels ? [0, 0] : horizontal ? [0, namesIn(left) - outside] : [16, 20];
		const along = horizontal ? width : height;
		const room = Math.max(0, along - before - after - 2 * inset);
		const start = Math.min(before + inset, along / 2);
		return tree.nodes.map(({ depth }, i): [x: number, y: number] => {
			const level = start + (levels ? (room * depth) / levels : room / 2);
			return horizontal
				? [left + level, top + places[i] * height]
				: [left + places[i] * width, top + level];
		});
	});

	const registration = ctx.register({
		...tree.mark,
		anchor: (_, i) => [...spots[i], tree.texts(i)],
		distance: (_, i, px, py) => (px - spots[i][0]) ** 2 + (py - spots[i][1]) ** 2
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const paths = $derived(spots.map(([x, y]) => circlePath(x, y, Math.max(r, 0))));

	// One path has the links of all of the nodes of a branch. A link is a curve from a parent.
	const branches = $derived.by(() => {
		const out: { category: string; d: string }[] = [];
		tree.nodes.forEach((node, i) => {
			if (node.parent < 0) {
				out.push({ category: tree.extras[i].category, d: '' });
				return;
			}
			const [[x0, y0], [x1, y1]] = [spots[node.parent], spots[i]];
			const middle = horizontal ? (x0 + x1) / 2 : (y0 + y1) / 2;
			const [a, b] = horizontal
				? [`${round(middle)},${round(y0)}`, `${round(middle)},${round(y1)}`]
				: [`${round(x0)},${round(middle)}`, `${round(x1)},${round(middle)}`];
			out[out.length - 1].d += `M${round(x0)},${round(y0)}C${a} ${b} ${round(x1)},${round(y1)}`;
		});
		return out;
	});

	/**
	 * The names that have room. A name is after its node, or above it for a parent, and it does not
	 * go over the next node. A long name in a horizontal tree is cut, with an ellipsis.
	 */
	const shown = $derived.by(() => {
		const [plotWidth, plotHeight] = [
			ctx.width - ctx.margin.left - ctx.margin.right,
			ctx.height - ctx.margin.top - ctx.margin.bottom
		];
		const leaves = tree.nodes.reduce((sum, node) => sum + (node.children.length ? 0 : 1), 0) || 1;
		return labelTexts.map((text, i) => {
			if (!horizontal) return labelSize.fits(text, plotWidth / leaves - 4, 16) ? text : '';
			const { children } = tree.nodes[i];
			const end = children.length ? spots[children[0]][0] : ctx.width - ctx.margin.right + outside;
			return labelSize.cut(text, end - spots[i][0] - beside, (plotHeight / leaves) * 1.2);
		});
	});
</script>

<!-- The arrows go to the parent, to a child and to a sibling. The nodes are the focus targets. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<g
	class={className}
	data-mark="tree"
	data-orientation={orientation}
	fill="currentColor"
	onkeydown={(event) => tree.keydown(event, prefix)}
>
	<!-- The names of the nodes have their parents, thus the links are for the eye only. -->
	<g aria-hidden="true" data-tree-links="" fill="none" stroke="currentColor">
		{#each branches as { category, d }, i (i)}
			{#if d}<path {d} data-category={category} />{/if}
		{/each}
	</g>
	{#each tree.points as p, i (p.key)}
		{@render point(pointState, prefix + i, p, tree.names[i], paths[i], {
			...tree.extras[i],
			glyph: true
		})}
	{/each}
	{#if labels}
		<g bind:this={labelsGroup} aria-hidden="true" data-tree-labels="" direction="ltr">
			{#each tree.points as p, i (p.key)}
				{@const parent = tree.nodes[i].children.length > 0}
				{@const at = [
					round(spots[i][0] + (horizontal ? r + 4 : 0)),
					round(spots[i][1] + (horizontal ? (parent ? -r - 4 : 0) : parent ? -r - 6 : r + 12))
				]}
				<text
					x={at[0]}
					y={at[1]}
					style:transform-origin={ctx.origin(at[0], at[1])}
					dy="0.32em"
					text-anchor={horizontal ? undefined : 'middle'}
					data-category={tree.extras[i].category}
					data-depth={tree.nodes[i].depth}
					visibility={shown[i] ? undefined : 'hidden'}
				>
					{shown[i] || labelTexts[i]}
				</text>
			{/each}
		</g>
	{/if}
</g>
