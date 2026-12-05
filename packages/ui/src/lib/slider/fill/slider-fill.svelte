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
	import { BROWSER } from 'esm-env';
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
	let { children, class: className = '', style, ...restProps }: SliderFillProps = $props();

	const ctx = useSliderContext('Slider.Fill');

	const startPercent = $derived(ctx.values.length > 1 ? ctx.getPercent(ctx.values[0]) : 0);
	const endPercent = $derived(ctx.getPercent(ctx.values[ctx.values.length - 1] ?? ctx.min));
	const sizePercent = $derived(Math.max(0, endPercent - startPercent));
	const positionStyle = $derived(
		ctx.orientation === 'vertical'
			? `position: absolute; bottom: ${startPercent}%; height: ${sizePercent}%;`
			: `position: absolute; inset-inline-start: ${startPercent}%; width: ${sizePercent}%;`
	);
	const resolvedStyle = $derived(`${positionStyle}${style ? ` ${style}` : ''}`);

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(restProps, OWN_PROPS, undefined, undefined, () => children);
	const render = BROWSER ? partClient : partServer;
</script>

{#snippet partClient()}
	<div
		class={host.synced(className)}
		style={resolvedStyle}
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
		class={className}
		style={resolvedStyle}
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
