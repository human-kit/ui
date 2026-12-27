<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { overflowAttributes, ownProps, ScrollAreaPart } from '../root/part.js';
	import { NO_TAB_STOP, type Axis } from '../root/state.svelte.js';

	const OWN_PROPS = ownProps('tabindex', 'role', 'contentClass');

	class ViewportPart extends ScrollAreaPart {
		get style() {
			const overflow = (axis: Axis) => (this.area.scrolls(axis) ? 'auto' : 'hidden');
			// `isolation` keeps a `z-index` of the content under the scrollbars.
			return `position: relative; isolation: isolate; overflow: ${overflow(0)} ${overflow(1)}; scrollbar-width: none;`;
		}

		// A paragraph wraps at the width of the area; a wide block makes the content wider, and the
		// observer of the content sees it.
		get contentStyle() {
			return this.area.scrolls(0) ? 'min-width: fit-content;' : '';
		}

		override get attributes() {
			const { area, props } = this;
			return {
				...super.attributes,
				...overflowAttributes(area.flags),
				// The arrow keys scroll an element that has the focus, and not every browser gives a
				// tab stop to an element that scrolls.
				tabindex: props.tabindex ?? (area.flags & NO_TAB_STOP ? undefined : 0),
				// A name needs a role.
				role: props.role ?? (props['aria-label'] || props['aria-labelledby'] ? 'region' : undefined)
			};
		}

		// `syncedContent` gives the element of the content, which is in the viewport.
		override connect(content: Element | null, from?: Element) {
			super.connect(content && content.parentElement, from?.parentElement ?? undefined);
			this.area.connect(this.element, content ?? undefined);
		}

		override get sync(): undefined {
			void super.sync;
			const content = this.element?.firstElementChild as HTMLElement | undefined;
			if (content) {
				content.style.cssText = this.contentStyle;
				const className = (this.props.contentClass as string | undefined) ?? '';
				if (content.className !== className) content.className = className;
			}
			return undefined;
		}
	}

	/** The attributes that the server spreads. A function, so that a client build drops it. */
	function serverAttributes(part: ViewportPart): Record<string, unknown> {
		return {
			...serverRest(part.props as Record<string, unknown>, part.own),
			...part.attributes,
			...part.fixed
		};
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { useScrollAreaContext } from '../root/context.js';
	import type { PartProps } from '../root/part.js';
	import type { ScrollAreaViewportProps } from '../types.js';

	/**
	 * ScrollArea.Viewport — the element that scrolls.
	 *
	 * It is a native scroller with its own scrollbars hidden. It is a tab stop while the content is
	 * longer than the area, thus the arrow keys scroll it. With an `aria-label` or an
	 * `aria-labelledby`, it is a `role="region"` with that name.
	 */
	let { element = $bindable(), ...props }: ScrollAreaViewportProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as PartProps;
	const part = new ViewportPart(
		own,
		useScrollAreaContext('ScrollArea.Viewport'),
		OWN_PROPS,
		{ 'data-scroll-area-viewport': 'true' },
		(node) => writeBindable(own, 'element', node)
	);
	const render = browser ? clientViewport : serverViewport;
</script>

{#snippet clientViewport(part: ViewportPart)}
	<div data-scroll-area-viewport="true">
		<div data-scroll-area-content="true">{@render syncedContent(part)}</div>
	</div>
{/snippet}

{#snippet serverViewport(part: ViewportPart)}
	<div {...serverAttributes(part)}>
		<div
			class={part.props.contentClass as string | undefined}
			data-scroll-area-content="true"
			style={part.contentStyle || undefined}
		>
			{@render (part.content as Snippet | undefined)?.()}
		</div>
	</div>
{/snippet}

{@render render(part)}
