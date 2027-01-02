<script lang="ts" generics="T">
	import { arcDistance, arcPath, polar } from '../internal/arc.js';
	import { sunburst } from '../internal/hierarchy.js';
	import { createLabelSize } from '../internal/label-size.svelte.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { createTree } from '../internal/tree.svelte.js';
	import { getChartPoints, useChartContext, type ChartPoint } from '../root/context.js';
	import type { ChartSunburstProps } from '../types.js';

	let {
		inner = 0.2,
		labels = true,
		class: className = '',
		...channels
	}: ChartSunburstProps<T> = $props();

	const ctx = useChartContext('Chart.Sunburst');
	const pointState = getChartPoints();
	const tree = createTree<T>(ctx, 'Chart.Sunburst', () => channels);

	// The circle is in the middle of the plot, and it fills its smaller side.
	const m = $derived(ctx.margin);
	const cx = $derived((m.left + ctx.width - m.right) / 2);
	const cy = $derived((m.top + ctx.height - m.bottom) / 2);
	const outer = $derived(
		Math.max(0, Math.min(ctx.width - m.left - m.right, ctx.height - m.top - m.bottom) / 2)
	);
	const hole = $derived(outer * Math.min(Math.max(inner, 0), 1));
	// One ring for each level.
	const levels = $derived(tree.nodes.reduce((most, node) => Math.max(most, node.depth + 1), 1));
	const ring = $derived((outer - hole) / levels);
	const angles = $derived(sunburst(tree.nodes));
	const radii = (i: number): [number, number] => {
		const start = hole + ring * tree.nodes[i].depth;
		return [start, start + ring];
	};
	/** The middle of a node, from the center of the circle. */
	const middle = (i: number) => polar(radii(i)[0] + ring / 2, (angles[i][0] + angles[i][1]) / 2);

	const registration = ctx.register({
		...tree.mark,
		anchor(_, i) {
			const [x, y] = middle(i);
			return [cx + x, cy + y, tree.texts(i)];
		},
		// Only the nodes near the pointer: the middle of the hole opens no tooltip.
		distance: (_, i, px, py) => arcDistance(...radii(i), ...angles[i], px - cx, py - cy)
	});
	$effect(() => registration.unregister);
	ctx.keepShape();
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const paths = $derived(tree.nodes.map((_, i) => arcPath(...radii(i), ...angles[i])));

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
	/** A label goes along the radius: its length is in the ring, and its height is in the angle. */
	function shows(i: number) {
		const [a0, a1] = angles[i];
		const chord = 2 * radii(i)[0] * Math.sin(Math.min(a1 - a0, Math.PI) / 2);
		return labelSize.fits(labelTexts[i], ring - 6, chord);
	}
	/** The turn of a label, in degrees. In the left half it turns back, thus no text is on its head. */
	function turn(i: number) {
		const degrees = ((angles[i][0] + angles[i][1]) * 90) / Math.PI;
		return round(degrees < 180 ? degrees - 90 : degrees - 270);
	}
</script>

<!-- The arrows go to the parent, to a child and to a sibling. The slices are the focus targets. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<g
	class={className}
	data-mark="sunburst"
	fill="currentColor"
	transform="translate({round(cx)},{round(cy)})"
	onkeydown={(event) => tree.keydown(event, prefix)}
>
	{#each tree.points as p, i (p.key)}
		{@render point(pointState, prefix + i, p, tree.names[i], paths[i], tree.extras[i])}
	{/each}
	{#if labels}
		<!-- The names of the slices already have these texts: the labels are for the eye only. -->
		<g bind:this={labelsGroup} aria-hidden="true" data-slice-labels="" text-anchor="middle">
			{#each tree.points as p, i (p.key)}
				<text
					transform="translate({middle(i).join()}) rotate({turn(i)})"
					data-turned=""
					dy="0.32em"
					data-category={tree.extras[i].category}
					data-depth={tree.nodes[i].depth}
					data-slice-label=""
					visibility={shows(i) ? undefined : 'hidden'}
				>
					{labelTexts[i]}
				</text>
			{/each}
		</g>
	{/if}
</g>
