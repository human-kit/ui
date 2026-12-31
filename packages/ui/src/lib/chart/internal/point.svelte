<!--
	The element of a point: one path, with the roving tab stop, the name and the states. A mark puts
	the colors on its group, and the path inherits them. It is a snippet and not a component, thus a
	mark with many points does not make a component for each one.
-->
<script module lang="ts">
	import { stateAttributes, type ChartPoint, type ChartPoints } from '../root/context.js';
	import { placed } from './path.js';

	/** The attributes that only some marks set. */
	export type PointExtras = {
		/** The category of the point, for the color of a slice or a node. */
		category?: string;
		/** The step of the color scale. */
		step?: number;
		/** Whether the point has no value. */
		empty?: boolean;
		/** The direction of a change: `up`, `down` or `same`. */
		direction?: string;
		/** The depth of a node in its hierarchy. */
		depth?: number;
		/** The CSS custom properties of the point. */
		style?: string;
		/** The position of a shape with its center at 0,0. */
		transform?: string;
		/** A small shape, as a dot: it keeps its form in a drawing that CSS stretches. */
		glyph?: boolean;
	};

	export { point };
</script>

{#snippet point(
	chart: ChartPoints,
	id: string,
	p: ChartPoint,
	label: string,
	d: string,
	extras?: PointExtras
)}
	{@const state = stateAttributes(chart.state(id, p))}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<path
		d={placed(d, extras?.transform)}
		transform={placed(extras?.transform)}
		data-point=""
		data-category={extras?.category}
		data-step={extras?.step}
		data-empty={extras?.empty ? '' : undefined}
		data-direction={extras?.direction}
		data-depth={extras?.depth}
		data-glyph={extras?.glyph ? '' : undefined}
		style={extras?.style}
		{id}
		role="img"
		tabindex={state.tabindex}
		aria-label={label}
		aria-current={state['aria-current']}
		data-focused={state['data-focused']}
		data-focus-visible={state['data-focus-visible']}
		data-selected={state['data-selected']}
	/>
{/snippet}
