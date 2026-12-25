<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { barAttributes, ownProps, ScrollAreaPart, type PartProps } from '../root/part.js';
	import type { ScrollAreaState } from '../root/state.svelte.js';
	import type { ScrollbarContext } from '../scrollbar/context.js';

	const OWN_PROPS = ownProps();

	class ThumbPart extends ScrollAreaPart {
		readonly #bar: ScrollbarContext;

		constructor(
			props: PartProps,
			area: ScrollAreaState,
			bar: ScrollbarContext,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, area, OWN_PROPS, { 'data-scroll-area-thumb': 'true' }, bind);
			this.#bar = bar;
		}

		get style() {
			const { area } = this;
			const { axis } = this.#bar;
			// The other side fills the track. The thumb has no size while nothing overflows.
			const length = area.thumbs[axis];
			let size = `${axis ? 'width: 100%; height' : 'height: 100%; width'}: ${length}px;`;
			// The length comes after the first paint: with a `transition` of the opacity, it fades in.
			if (!length) size += ' opacity: 0;';
			// The scrollbar lets a touch through, and the thumb takes it back while it shows.
			return area.touch && area.visible(axis) ? `${size} pointer-events: auto;` : size;
		}

		override get attributes() {
			return { ...super.attributes, ...barAttributes(this.area, this.#bar.axis) };
		}

		override connect(element: Element | null, from?: Element) {
			super.connect(element, from);
			this.area.connectThumb(this.#bar.axis, this.element);
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { useScrollAreaContext } from '../root/context.js';
	import { useScrollbarContext } from '../scrollbar/context.js';
	import type { ScrollAreaThumbProps } from '../types.js';

	/**
	 * ScrollArea.Thumb — the part of the track that shows where the content is.
	 *
	 * Its length is the part of the content that the user sees, and it is never shorter than the
	 * `minThumbSize` of the scrollbar. It moves with the `translate` property, thus `transform`
	 * is free for your styles. The user drags it to scroll.
	 */
	let { element = $bindable(), ...props }: ScrollAreaThumbProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as PartProps;
	const part = new ThumbPart(
		own,
		useScrollAreaContext('ScrollArea.Thumb'),
		useScrollbarContext('ScrollArea.Thumb'),
		(node) => writeBindable(own, 'element', node)
	);
	const render = browser ? clientThumb : serverDiv;
</script>

{#snippet clientThumb(part: ThumbPart)}
	<div data-scroll-area-thumb="true">{@render syncedContent(part)}</div>
{/snippet}

{@render render(part)}
