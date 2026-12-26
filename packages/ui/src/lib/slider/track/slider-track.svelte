<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-slider-track',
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
	import type { SliderTrackProps } from '../types.js';

	/**
	 * Slider.Track — the rail, and the surface of the pointer.
	 *
	 * A press on it moves the nearest thumb to the pointer and starts a drag. The thumbs sit in
	 * it, positioned along it in percent of the value. It is `position: relative` for that, and
	 * `touch-action` of `pan-y` (`pan-x` when vertical): a drag along the slider moves the
	 * thumb, and a swipe across it scrolls the page.
	 */
	let {
		children,
		class: className,
		element = $bindable(),
		style,
		onpointerdown,
		...restProps
	}: SliderTrackProps = $props();

	const ctx = useSliderContext('Slider.Track');

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerdown?.(event);
		if (event.defaultPrevented) return;
		ctx.startDrag(event);
	}

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `browser` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => {
			element = node as HTMLDivElement | null;
			ctx.setTrackRef(element);
		},
		() => children
	);
	// The template reads `sync` as a property (`sync ?? value`), not through a method call: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = browser ? partClient : partServer;
</script>

{#snippet partClient()}
	<!-- A pointer press on the track moves a thumb; the keyboard works on the thumbs. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class={host.sync ?? className ?? ''}
		style={`position: relative; touch-action: ${ctx.orientation === 'vertical' ? 'pan-x' : 'pan-y'};${style ? ` ${style}` : ''}`}
		data-slider-track="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		data-readonly={ctx.isReadOnly || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-dragging={ctx.draggingIndex !== null || undefined}
		onpointerdown={handlePointerDown}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet partServer()}
	<div
		{...restProps}
		class={className ?? ''}
		style={`position: relative; touch-action: ${ctx.orientation === 'vertical' ? 'pan-x' : 'pan-y'};${style ? ` ${style}` : ''}`}
		data-slider-track="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		data-readonly={ctx.isReadOnly || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-dragging={ctx.draggingIndex !== null || undefined}
		onpointerdown={handlePointerDown}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
