<script lang="ts" module>
	import { untrack } from 'svelte';
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { barAttributes, ownProps, ScrollAreaPart, type PartProps } from '../root/part.js';
	import { BAR_HOVERED, OVERFLOW, type Axis, type ScrollAreaState } from '../root/state.svelte.js';
	import type { ScrollbarContext } from './context.js';

	const OWN_PROPS = ownProps('orientation', 'minThumbSize', 'aria-hidden');

	class ScrollbarPart extends ScrollAreaPart implements ScrollbarContext {
		// Fixed at the start: the thumb and the root refer to it.
		readonly axis: Axis;

		constructor(
			props: PartProps,
			area: ScrollAreaState,
			bind: (element: HTMLElement | null) => void
		) {
			super(
				props,
				area,
				OWN_PROPS,
				{ 'aria-hidden': 'true', 'data-scroll-area-scrollbar': 'true' },
				bind
			);
			this.axis = untrack(() => props.orientation ?? area.orientation) === 'horizontal' ? 0 : 1;
		}

		get style() {
			const { area, axis } = this;
			let style = axis
				? 'top: 0; bottom: var(--scroll-area-corner-height, 0px); inset-inline-end: 0;'
				: 'bottom: 0; inset-inline: 0 var(--scroll-area-corner-width, 0px);';
			// Not `display: none` while it is hidden: the length of the track must stay readable.
			if (!area.visible(axis)) {
				style += ' opacity: 0; pointer-events: none;';
				if (!(area.flags & (OVERFLOW << axis))) style += ' visibility: hidden;';
			} else if (area.touch) {
				// A finger on the track scrolls the content as on any page. The thumb takes the touch.
				style += ' pointer-events: none;';
			}
			return `position: absolute; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; ${style}`;
		}

		override get attributes() {
			return { ...super.attributes, ...barAttributes(this.area, this.axis) };
		}

		override connect(element: Element | null, from?: Element) {
			super.connect(element, from);
			this.area.connectBar(
				this.axis,
				this.element && {
					element: this.element,
					minThumbSize: () => (this.props.minThumbSize as number | undefined) ?? 24
				}
			);
		}

		readonly press = (event: PointerEvent) => this.area.press(this.axis, event);
		readonly wheel = (event: WheelEvent) => this.area.wheel(event);
		readonly enter = () => this.area.set(BAR_HOVERED << this.axis, true);
		readonly leave = () => {
			this.area.linger(this.axis);
			this.area.set(BAR_HOVERED << this.axis, false);
		};
	}

	// A press on the scrollbar does not take the focus from the content.
	function keepFocus(event: Event) {
		event.preventDefault();
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { useScrollAreaContext } from '../root/context.js';
	import type { ScrollAreaScrollbarProps } from '../types.js';
	import { setScrollbarContext } from './context.js';

	/**
	 * ScrollArea.Scrollbar — the track of a scrollbar, over the end edge of the area.
	 *
	 * A press on the track moves the content by a page towards the pointer, and it repeats while
	 * the user holds the press. With `Shift` or `Alt`, the thumb goes to the pointer. The
	 * scrollbar is `aria-hidden`: the viewport is a native scroller, and assistive technology
	 * reads the scroll from it.
	 */
	let { element = $bindable(), ...props }: ScrollAreaScrollbarProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as PartProps;
	const part = new ScrollbarPart(own, useScrollAreaContext('ScrollArea.Scrollbar'), (node) =>
		writeBindable(own, 'element', node)
	);
	setScrollbarContext(part);
	const render = browser ? clientScrollbar : serverDiv;
</script>

{#snippet clientScrollbar(part: ScrollbarPart)}
	<div
		aria-hidden="true"
		data-scroll-area-scrollbar="true"
		onpointerdown={part.press}
		onmousedown={keepFocus}
		onpointerenter={part.enter}
		onpointerleave={part.leave}
		onwheel={part.wheel}
	>
		{@render syncedContent(part)}
	</div>
{/snippet}

{@render render(part)}
