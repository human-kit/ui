<script lang="ts">
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import { useChartContext } from '../root/context.js';
	import type { ChartPlotProps } from '../types.js';

	let {
		children,
		class: className = '',
		element = $bindable(),
		...restProps
	}: ChartPlotProps = $props();

	const ctx = useChartContext('Chart.Plot');

	// The width is not known on the server, nor at the first frame. The drawing has the default
	// width then, and it goes to the width of the box with no script. A chart with a round mark is
	// centred: its `viewBox` is the square of the circle, thus it has its size in each box that
	// holds it. Another chart has no `viewBox`: the CSS below stretches the plot between its
	// margins. A consumer with its own `preserveAspectRatio` keeps the `viewBox` of the whole drawing.
	const mode = $derived(
		!ctx.fluid || restProps.preserveAspectRatio ? undefined : ctx.keepsShape ? 'even' : 'stretch'
	);
	const viewBox = $derived.by(() => {
		if (mode === 'stretch') return undefined;
		const side = mode === 'even' ? Math.min(ctx.width, ctx.height) : ctx.width;
		return `${(ctx.width - side) / 2} 0 ${side} ${ctx.height}`;
	});
	const stretched = (value: number) => (mode === 'stretch' ? `${value}px` : undefined);
	/** The margins of a stretched drawing, as the rule of a style sheet. */
	const margins = () => {
		const { left, right } = ctx.margin;
		return `[data-chart-id='${ctx.instanceId}']{--hk-chart-left:${left}px;--hk-chart-right:${right}px;--hk-chart-inner:${ctx.width - left - right}px}`;
	};
	// Each handler of the chart runs after the one that the consumer gives to the plot.
	const handlers = Object.fromEntries(
		Object.entries(ctx.plotHandlers).map(([name, run]) => [
			name,
			(event: never) => {
				if (!consumerPrevents(restProps[name as keyof typeof ctx.plotHandlers], event)) run(event);
			}
		])
	);
	/**
	 * Gives the SVG to the chart. `bind:this` does it too, with more code in each application. The
	 * chart keeps the element: without a binding, Svelte drops a value written to a prop.
	 */
	function attached(node: SVGSVGElement) {
		element = ctx.plotElement = node;
		const { style } = node;
		// A finger that stays on a point must not select the text of a label near it.
		style.userSelect ||= style.webkitUserSelect ||= 'none';
		return () => {
			element = ctx.plotElement = null;
		};
	}
</script>

<!--
	The handlers act on the focused point: the points are the interactive elements.
	`application` makes a screen reader go into focus mode on a point, thus the arrow keys come to
	the chart. With `group`, a screen reader in browse mode keeps the arrow keys for itself.
	Before the first measure, the SVG fills its container: on a narrow screen, the default width
	must not make the page wider.
-->
<svg
	{@attach attached}
	class={className}
	width={ctx.fluid ? '100%' : ctx.width}
	height={ctx.height}
	{viewBox}
	data-fluid={mode}
	data-chart-id={mode === 'stretch' ? ctx.instanceId : undefined}
	style:--hk-chart-width={stretched(ctx.width)}
	role="application"
	aria-roledescription="chart"
	{...ctx.labels}
	data-plot=""
	{...restProps}
	{...handlers}
>
	{@render children?.()}
	<!-- After the children: a server knows the margins only when all of the parts are there. -->
	{#if mode === 'stretch'}
		<svelte:element this={'style'}>{margins()}</svelte:element>
	{/if}
</svg>

<!--
	All of the rules act only on a drawing of the default width, thus on a chart of which the width is
	not known. `tan(atan2(a, b))` is `a / b` as a number. The y axis keeps its place, the right one
	moves with the edge, and the rest of the plot is stretched between the margins. Text, circles and
	symbols take the stretch back, and strokes keep their width.
-->
<style>
	@property --hk-chart-box {
		syntax: '<length>';
		inherits: true;
		initial-value: 0px;
	}

	:global([data-plot][data-fluid='stretch']) {
		container-type: inline-size;
		/* In a box that takes the width of its content, the plot has the default width. */
		contain-intrinsic-inline-size: var(--hk-chart-width);
	}

	:global([data-plot][data-fluid='stretch'] > *) {
		--hk-chart-box: 100cqw;
		--hk-chart-stretch: tan(
			atan2(
				var(--hk-chart-box) - var(--hk-chart-left) - var(--hk-chart-right),
				var(--hk-chart-inner)
			)
		);
		translate: calc(var(--hk-chart-left) * (1 - var(--hk-chart-stretch))) 0;
		scale: var(--hk-chart-stretch) 1;
	}

	:global([data-plot][data-fluid='stretch'] > [data-axis='left']) {
		translate: none;
		scale: none;
	}

	:global([data-plot][data-fluid='stretch'] > [data-axis='right']) {
		translate: calc(var(--hk-chart-box) - var(--hk-chart-width)) 0;
		scale: none;
	}

	:global(
		[data-plot][data-fluid='stretch']
			> :not([data-axis='left'], [data-axis='right'])
			:is(text, circle, [data-glyph])
	) {
		scale: calc(1 / var(--hk-chart-stretch)) 1;
	}

	:global([data-plot][data-fluid='stretch'] :is(circle, [data-glyph])) {
		transform-box: fill-box;
		transform-origin: center;
	}

	:global([data-plot][data-fluid='stretch'] *) {
		vector-effect: non-scaling-stroke;
	}
</style>
