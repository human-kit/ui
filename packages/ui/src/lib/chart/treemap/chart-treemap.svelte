<script lang="ts" generics="T">
	import { treemap } from '../internal/hierarchy.js';
	import { createLabelSize } from '../internal/label-size.svelte.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { rectDistance, rectPath } from '../internal/rect.js';
	import { createTree } from '../internal/tree.svelte.js';
	import { getChartPoints, useChartContext, type ChartPoint } from '../root/context.js';
	import type { ChartTreemapProps } from '../types.js';

	let {
		padding = 2,
		header = 20,
		radius = 0,
		labels = true,
		class: className = '',
		...channels
	}: ChartTreemapProps<T> = $props();

	const ctx = useChartContext('Chart.Treemap');
	const pointState = getChartPoints();
	const tree = createTree<T>(ctx, 'Chart.Treemap', () => channels);

	const layout = $derived.by(() => {
		const { left, right, top, bottom } = ctx.margin;
		const area = {
			x: left,
			y: top,
			width: Math.max(0, ctx.width - left - right),
			height: Math.max(0, ctx.height - top - bottom)
		};
		// Without labels, a parent needs no space for its name.
		return treemap(tree.nodes, area, Math.max(padding, 0), labels ? Math.max(header, 0) : 0);
	});

	const registration = ctx.register({
		...tree.mark,
		anchor(_, i) {
			const { x, y, width } = layout.rects[i];
			return [x + width / 2, y, tree.texts(i)];
		},
		// A child is on its parent, thus the deepest tile at a position is the nearest one.
		distance(_, i, px, py) {
			const { width, height } = layout.rects[i];
			if (!width || !height) return Infinity;
			return rectDistance(layout.rects[i], px, py) || -1 - tree.nodes[i].depth;
		}
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const paths = $derived(layout.rects.map((rect) => rectPath(rect, radius)));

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
	function shows(i: number) {
		const { width, height } = layout.rects[i];
		const parent = tree.nodes[i].children.length > 0;
		const space = parent ? layout.headers[i] : height - 4;
		return labelSize.fits(labelTexts[i], width - 2 * INSET, space);
	}
</script>

<!-- The arrows go to the parent, to a child and to a sibling. The tiles are the focus targets. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<g
	class={className}
	data-mark="treemap"
	fill="currentColor"
	onkeydown={(event) => tree.keydown(event, prefix)}
>
	{#each tree.points as p, i (p.key)}
		{@render point(pointState, prefix + i, p, tree.names[i], paths[i], tree.extras[i])}
	{/each}
	{#if labels}
		<!-- The names of the tiles already have these texts: the labels are for the eye only. -->
		<g bind:this={labelsGroup} aria-hidden="true" data-tile-labels="" direction="ltr">
			{#each tree.points as p, i (p.key)}
				<text
					x={round(layout.rects[i].x + INSET)}
					y={round(layout.rects[i].y + (layout.headers[i] || header) / 2)}
					style:transform-origin={ctx.origin(
						round(layout.rects[i].x + INSET),
						round(layout.rects[i].y + (layout.headers[i] || header) / 2)
					)}
					dy="0.32em"
					data-category={tree.extras[i].category}
					data-depth={tree.nodes[i].depth}
					data-tile-label={tree.nodes[i].children.length ? 'parent' : 'leaf'}
					visibility={shows(i) ? undefined : 'hidden'}
				>
					{labelTexts[i]}
				</text>
			{/each}
		</g>
	{/if}
</g>
