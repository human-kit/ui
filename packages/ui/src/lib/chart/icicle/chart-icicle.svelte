<script lang="ts" generics="T">
	import { sunburst } from '../internal/hierarchy.js';
	import { createLabelSize } from '../internal/label-size.svelte.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { rectDistance, rectPath, type Rect } from '../internal/rect.js';
	import { createTree } from '../internal/tree.svelte.js';
	import { getChartPoints, useChartContext, type ChartPoint } from '../root/context.js';
	import type { ChartIcicleProps } from '../types.js';

	let {
		orientation = 'vertical',
		padding = 1,
		radius = 0,
		labels = true,
		class: className = '',
		...channels
	}: ChartIcicleProps<T> = $props();

	const ctx = useChartContext('Chart.Icicle');
	const pointState = getChartPoints();
	const tree = createTree<T>(ctx, 'Chart.Icicle', () => channels);

	const horizontal = $derived(orientation === 'horizontal');
	const levels = $derived(tree.nodes.reduce((most, node) => Math.max(most, node.depth + 1), 1));
	// The parts of a turn are the same as in a sunburst: here they are parts of a side of the plot.
	const parts = $derived(sunburst(tree.nodes));

	const rects = $derived.by(() => {
		const { left, right, top, bottom } = ctx.margin;
		const [width, height] = [ctx.width - left - right, ctx.height - top - bottom].map((size) =>
			Math.max(0, size)
		);
		const [across, level] = horizontal ? [height, width / levels] : [width, height / levels];
		return tree.nodes.map(({ depth }, i): Rect => {
			const [from, to] = parts[i].map((part) => (part / (2 * Math.PI)) * across);
			// Half of the space is on each side. A small node keeps half of its size.
			const [gap, side] = [to - from, level].map((size) =>
				Math.min(Math.max(padding, 0) / 2, size / 4)
			);
			const [a, length] = [from + gap, to - from - 2 * gap];
			const [b, thickness] = [level * depth + side, level - 2 * side];
			return horizontal
				? { x: left + b, y: top + a, width: thickness, height: length }
				: { x: left + a, y: top + b, width: length, height: thickness };
		});
	});

	const registration = ctx.register({
		...tree.mark,
		anchor(_, i) {
			const { x, y, width } = rects[i];
			return [x + width / 2, y, tree.texts(i)];
		},
		distance: (_, i, px, py) =>
			rects[i].width && rects[i].height ? rectDistance(rects[i], px, py) : Infinity
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const paths = $derived(rects.map((rect) => rectPath(rect, radius)));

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
	const INSET = 6;
	const shows = (i: number) =>
		labelSize.fits(labelTexts[i], rects[i].width - 2 * INSET, rects[i].height - 2);
</script>

<!-- The arrows go to the parent, to a child and to a sibling. The tiles are the focus targets. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<g
	class={className}
	data-mark="icicle"
	data-orientation={orientation}
	fill="currentColor"
	onkeydown={(event) => tree.keydown(event, prefix)}
>
	{#each tree.points as p, i (p.key)}
		{@render point(pointState, prefix + i, p, tree.names[i], paths[i], tree.extras[i])}
	{/each}
	{#if labels}
		<!-- The names of the tiles already have these texts: the labels are for the eye only. -->
		<g bind:this={labelsGroup} aria-hidden="true" data-icicle-labels="" direction="ltr">
			{#each tree.points as p, i (p.key)}
				<text
					x={round(rects[i].x + INSET)}
					y={round(rects[i].y + rects[i].height / 2)}
					style:transform-origin={ctx.origin(
						round(rects[i].x + INSET),
						round(rects[i].y + rects[i].height / 2)
					)}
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
