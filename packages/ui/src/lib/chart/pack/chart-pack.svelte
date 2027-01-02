<script lang="ts" generics="T">
	import { circlePath, plotCircle } from '../internal/circle.js';
	import { createLabelSize } from '../internal/label-size.svelte.js';
	import { packLayout } from '../internal/pack.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { createTree } from '../internal/tree.svelte.js';
	import { getChartPoints, useChartContext, type ChartPoint } from '../root/context.js';
	import type { ChartPackProps } from '../types.js';

	let {
		padding = 4,
		labels = true,
		class: className = '',
		...channels
	}: ChartPackProps<T> = $props();

	const ctx = useChartContext('Chart.Pack');
	const pointState = getChartPoints();
	const tree = createTree<T>(ctx, 'Chart.Pack', () => channels);

	const plot = $derived(plotCircle(ctx));
	const circles = $derived(packLayout(tree.nodes, plot.r * 2, Math.max(padding, 0)));

	const registration = ctx.register({
		...tree.mark,
		anchor(_, i) {
			const { x, y, r } = circles[i];
			return [plot.cx + x, plot.cy + y - r, tree.texts(i)];
		},
		// A child is on its parent, thus the deepest circle at a position is the nearest one.
		distance(_, i, px, py) {
			const { x, y, r } = circles[i];
			const away = Math.hypot(px - plot.cx - x, py - plot.cy - y) - r;
			if (!r) return Infinity;
			return away > 0 ? away ** 2 : -1 - tree.nodes[i].depth;
		}
	});
	$effect(() => registration.unregister);
	ctx.keepShape();
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const paths = $derived(circles.map(({ x, y, r }) => circlePath(x, y, r)));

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
	/** Only the nodes without children have a label: the circles of the children cover a parent. */
	function shows(i: number) {
		const { r } = circles[i];
		return !tree.nodes[i].children.length && labelSize.fits(labelTexts[i], 2 * r - 8, r);
	}
</script>

<!-- The arrows go to the parent, to a child and to a sibling. The circles are the focus targets. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<g
	class={className}
	data-mark="pack"
	fill="currentColor"
	transform="translate({round(plot.cx)},{round(plot.cy)})"
	onkeydown={(event) => tree.keydown(event, prefix)}
>
	{#each tree.points as p, i (p.key)}
		{@render point(pointState, prefix + i, p, tree.names[i], paths[i], tree.extras[i])}
	{/each}
	{#if labels}
		<!-- The names of the circles already have these texts: the labels are for the eye only. -->
		<g bind:this={labelsGroup} aria-hidden="true" data-pack-labels="" text-anchor="middle">
			{#each tree.points as p, i (p.key)}
				<text
					x={round(circles[i].x)}
					y={round(circles[i].y)}
					style:transform-origin={ctx.origin(round(circles[i].x), round(circles[i].y))}
					dy="0.32em"
					data-category={tree.extras[i].category}
					data-depth={tree.nodes[i].depth}
					visibility={shows(i) ? undefined : 'hidden'}
				>
					{labelTexts[i]}
				</text>
			{/each}
		</g>
	{/if}
</g>
