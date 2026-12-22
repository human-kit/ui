<!--
	The element of a point: one path, with the roving tab stop, the name and the states. A mark puts
	the colors on its group, and the path inherits them. It is a snippet and not a component, thus a
	mark with many points does not make a component for each one.
-->
<script module lang="ts">
	import type { ChartPoint, ChartPointState } from '../root/context.js';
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
	};

	export { point };
</script>

{#snippet point(
	state: ChartPointState,
	id: string,
	p: ChartPoint,
	label: string,
	d: string,
	extras?: PointExtras
)}
	<!-- The points are a roving tab stop: one has 0, the rest -1. -->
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
		style={extras?.style}
		{id}
		role="img"
		tabindex={state.tabStop === id ? 0 : -1}
		aria-label={label}
		aria-current={state.selected.key === p.key && state.selected.series === p.series
			? 'true'
			: undefined}
		data-focused={state.focusedId === id ? 'true' : undefined}
		data-focus-visible={state.visibleId === id ? 'true' : undefined}
		data-selected={state.selected.key === p.key && state.selected.series === p.series
			? 'true'
			: undefined}
	/>
{/snippet}
