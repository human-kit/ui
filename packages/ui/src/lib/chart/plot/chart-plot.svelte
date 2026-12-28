<script lang="ts">
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import { useChartContext } from '../root/context.js';
	import type { ChartPlotProps } from '../types.js';

	let {
		children,
		class: className = '',
		element: elementProp = $bindable(),
		...restProps
	}: ChartPlotProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<SVGSVGElement | null>(null);

	const ctx = useChartContext('Chart.Plot');
	// Each handler of the chart runs after the one that the consumer gives to the plot.
	const handlers = Object.fromEntries(
		Object.entries(ctx.plotHandlers).map(([name, run]) => [
			name,
			(event: never) => {
				if (!consumerPrevents(restProps[name as keyof typeof ctx.plotHandlers], event)) run(event);
			}
		])
	);
	$effect(() => {
		ctx.plotElement = element;
		if (!element) return;
		const { style } = element;
		// A finger that stays on a point must not select the text of a label near it.
		style.userSelect ||= style.webkitUserSelect ||= 'none';
	});
</script>

<!--
	The handlers act on the focused point: the points are the interactive elements.
	`application` makes a screen reader go into focus mode on a point, thus the arrow keys come to
	the chart. With `group`, a screen reader in browse mode keeps the arrow keys for itself.
	Before the first measure, the SVG fills its container: on a narrow screen, the default width
	must not make the page wider.
-->
<svg
	bind:this={() => element, (node) => (elementProp = element = node)}
	class={className}
	width={ctx.fluid ? '100%' : ctx.width}
	height={ctx.height}
	viewBox="0 0 {ctx.width} {ctx.height}"
	direction="ltr"
	role="application"
	aria-roledescription="chart"
	{...ctx.labels}
	data-plot=""
	{...restProps}
	{...handlers}
>
	{@render children?.()}
</svg>
