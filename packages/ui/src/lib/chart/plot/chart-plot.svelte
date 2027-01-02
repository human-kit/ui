<script lang="ts">
	import { browser } from '../../internal/environment.js';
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
	// width then, and the CSS below takes it to the width of the box with no script, thus the SVG has
	// no `viewBox`: the plot stretches between its margins, and a drawing with a shape of its own, as
	// a circle or a map, stays in the middle and gets as large as its box lets it. A consumer with its
	// own `preserveAspectRatio` keeps the `viewBox` of the whole drawing.
	const mode = $derived(
		!ctx.fluid || restProps.preserveAspectRatio
			? undefined
			: ctx.shape === undefined
				? 'stretch'
				: 'fit'
	);
	/** What only the parts know, as the rule of a style sheet. */
	const measures = () => {
		const { left, right, top, bottom } = ctx.margin;
		const [across, down] = [ctx.width - left - right, ctx.height - top - bottom];
		const side = Math.min(across, down);
		const { shape } = ctx;
		const [width, height] = shape === 'circle' ? [side, side] : (shape ?? []);
		const own =
			height === undefined
				? `inner:${across}px`
				: // `tallest` is how much larger the drawing can get before it has all of the height.
					`across:${width || 1}px;--hk-chart-tallest:${down / height || 1};--hk-chart-cx:${left + across / 2}px;--hk-chart-cy:${top + down / 2}px`;
		return `[data-chart-id='${ctx.instanceId}']{--hk-chart-left:${left}px;--hk-chart-right:${right}px;--hk-chart-${own}}`;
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
		// The same style sheet as the one of a server. The code of `svelte:element` is larger.
		$effect(() => {
			if (!mode) return;
			const sheet = document.createElementNS(node.namespaceURI, 'style');
			sheet.textContent = measures();
			node.append(sheet);
			return () => sheet.remove();
		});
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
	viewBox={mode ? undefined : `0 0 ${ctx.width} ${ctx.height}`}
	data-fluid={mode}
	data-chart-id={mode ? ctx.instanceId : undefined}
	style:--hk-chart-width={mode && `${ctx.width}px`}
	style:--hk-chart-height={mode && `${ctx.height}px`}
	role="application"
	aria-roledescription="chart"
	{...ctx.labels}
	data-plot=""
	{...restProps}
	{...handlers}
>
	{@render children?.()}
	<!-- After the children: a server knows the margins only when all of the parts are there. -->
	{#if !browser && mode}
		<svelte:element this={'style'}>{measures()}</svelte:element>
	{/if}
</svg>

<!--
	All of the rules act only on a drawing of the default width, thus on a chart of which the width is
	not known, and only on the parts of the chart: a child of the consumer with a place in percent is
	already right. `tan(atan2(a, b))` is `a / b` as a number.

	Stretched: the y axis keeps its place, the right one moves with the edge, and the rest of the plot
	is stretched between the margins. Text, circles and symbols take the stretch back, and strokes keep
	their width. Fit: the drawing keeps its proportions and takes the size that its box gives it, as
	the browser does. Its text does not get larger with it, but gets smaller, so no label is cut.
-->
<style>
	@property --hk-chart-box {
		syntax: '<length>';
		inherits: true;
		initial-value: 0px;
	}

	:global([data-plot][data-fluid]) {
		/* A font that is wider than the guess of the margins must not cut a label. */
		overflow: visible;
		container-type: inline-size;
		/* In a box that takes the width of its content, the plot has the default width. */
		contain-intrinsic-inline-size: var(--hk-chart-width);
	}

	:global(
		[data-plot][data-fluid='stretch']
			> :is([data-mark], [data-grid], [data-rule], [data-axis='top'], [data-axis='bottom'])
	) {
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

	:global([data-plot][data-fluid='stretch'] > [data-axis='right']) {
		--hk-chart-box: 100cqw;
		translate: calc(var(--hk-chart-box) - var(--hk-chart-width)) 0;
	}

	:global(
		[data-plot][data-fluid='stretch']
			> :is([data-mark], [data-grid], [data-rule], [data-axis='top'], [data-axis='bottom'])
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

	:global([data-plot][data-fluid='fit'] > :is([data-mark], [data-axis], [data-grid], [data-rule])) {
		--hk-chart-box: 100cqw;
		--hk-chart-fit: min(
			tan(
				atan2(
					var(--hk-chart-box) - var(--hk-chart-left) - var(--hk-chart-right),
					var(--hk-chart-across)
				)
			),
			var(--hk-chart-tallest)
		);
		translate: calc(
				var(--hk-chart-left) +
					(var(--hk-chart-box) - var(--hk-chart-left) - var(--hk-chart-right)) / 2 -
					var(--hk-chart-cx) * var(--hk-chart-fit)
			)
			calc(var(--hk-chart-cy) * (1 - var(--hk-chart-fit)));
		scale: var(--hk-chart-fit);
	}

	/* Not a turned text: its place is a part of its transform, thus a scale would move it. */
	:global(
		[data-plot][data-fluid='fit']
			> :is([data-mark], [data-axis], [data-grid], [data-rule])
			text:not([data-turned], [data-axis-label])
	) {
		scale: calc(1 / max(1, var(--hk-chart-fit)));
	}

	:global([data-plot][data-fluid='fit'] *) {
		vector-effect: non-scaling-stroke;
	}
</style>
