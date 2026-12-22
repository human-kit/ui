<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { overflowAttributes, ownProps, ScrollAreaPart, type PartProps } from './part.js';
	import { DRAGGING, HOVERED, SCROLLING, ScrollAreaState } from './state.svelte.js';

	const OWN_PROPS = ownProps('orientation', 'visibility', 'hideDelay', 'viewport');

	class RootPart extends ScrollAreaPart {
		get style() {
			return `position: relative; ${this.area.variables}`;
		}

		override get attributes() {
			const flags = this.area.flags;
			// The flags of the two axes: the area does not tell which one scrolls.
			const has = (flag: number) => (flags & flag) !== 0 || undefined;
			return {
				...super.attributes,
				'data-orientation': this.area.orientation,
				'data-hovered': has(HOVERED),
				'data-scrolling': has(SCROLLING * 3),
				'data-dragging': has(DRAGGING * 3),
				...overflowAttributes(flags)
			};
		}

		// A finger has no hover: a touch shows the scrollbars only while the content scrolls.
		readonly enter = (event: PointerEvent) => {
			if (event.pointerType !== 'touch') this.area.hover(true);
		};
		readonly leave = (event: PointerEvent) => {
			if (event.pointerType !== 'touch') this.area.hover(false);
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { ScrollAreaRootProps } from '../types.js';
	import { setScrollAreaContext } from './context.js';

	/**
	 * ScrollArea.Root — an area that scrolls, with scrollbars that your CSS draws.
	 *
	 * The browser scrolls the viewport: the wheel, the touch, the keyboard and the momentum are
	 * the native ones. The root holds the state of the scroll for the parts, and it shows the edges
	 * with hidden content as data attributes and as CSS variables, for a fade or a shadow.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding, and
	// Svelte makes no prop signal for it.
	let { element = $bindable(), ...props }: ScrollAreaRootProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as PartProps;
	const area = new ScrollAreaState(own);
	const part = new RootPart(own, area, OWN_PROPS, { 'data-scroll-area-root': 'true' }, (node) =>
		writeBindable(own, 'element', node)
	);
	setScrollAreaContext(area);

	if (browser) {
		$effect(() => {
			// A new direction changes which axes can scroll.
			void area.orientation;
			untrack(() => area.remeasure());
		});
		if ('viewport' in own) {
			$effect(() => {
				const viewport = own.viewport as HTMLElement | null | undefined;
				untrack(() => area.connect(viewport ?? null));
				return () => area.connect(null);
			});
		}
	}

	const render = browser ? clientRoot : serverDiv;
</script>

{#snippet clientRoot(part: RootPart)}
	<!-- The pointer only shows and hides the scrollbars. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div data-scroll-area-root="true" onpointerenter={part.enter} onpointerleave={part.leave}>
		{@render syncedContent(part)}
	</div>
{/snippet}

{@render render(part)}
