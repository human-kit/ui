<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-slider-fill',
		'data-orientation',
		'data-disabled',
		'data-readonly',
		'data-invalid',
		'data-dragging'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { useSliderContext } from '../root/context.js';
	import type { SliderFillProps } from '../types.js';

	/**
	 * Slider.Fill — the part of the track between `min` and the thumb, or between the two thumbs
	 * of a range.
	 *
	 * It is positioned in percent of the value: `inset-inline-start` and `width` on a horizontal
	 * track, `bottom` and `height` on a vertical one. The logical property follows the direction
	 * of the text on its own.
	 */
	let { children, class: className, style, ...restProps }: SliderFillProps = $props();

	const ctx = useSliderContext('Slider.Fill');

	// One function, which the template reads in one derived, rather than a derived per step.
	function resolvedStyle() {
		const values = ctx.values;
		const start = values.length > 1 ? ctx.getPercent(values[0]) : 0;
		const size = Math.max(0, ctx.getPercent(values[values.length - 1] ?? ctx.min) - start);
		const position =
			ctx.orientation === 'vertical'
				? `position: absolute; bottom: ${start}%; height: ${size}%;`
				: `position: absolute; inset-inline-start: ${start}%; width: ${size}%;`;
		return `${position}${style ? ` ${style}` : ''}`;
	}

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `browser` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(restProps, OWN_PROPS, undefined, undefined, () => children);
	// The template reads `sync` as a property (`sync ?? value`), not through a method call: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = browser ? partClient : partServer;
</script>

{#snippet partClient()}
	<div
		class={host.sync ?? className ?? ''}
		style={resolvedStyle()}
		data-slider-fill="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		data-readonly={ctx.isReadOnly || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-dragging={ctx.draggingIndex !== null || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet partServer()}
	<div
		{...restProps}
		class={className ?? ''}
		style={resolvedStyle()}
		data-slider-fill="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		data-readonly={ctx.isReadOnly || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-dragging={ctx.draggingIndex !== null || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
