<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { ownProps, ScrollAreaPart, type PartProps } from '../root/part.js';

	const OWN_PROPS = ownProps('aria-hidden');

	class CornerPart extends ScrollAreaPart {
		get style() {
			return (
				'position: absolute; bottom: 0; inset-inline-end: 0; overflow: hidden; ' +
				'width: var(--scroll-area-corner-width, 0px); height: var(--scroll-area-corner-height, 0px);'
			);
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { useScrollAreaContext } from '../root/context.js';
	import type { ScrollAreaCornerProps } from '../types.js';

	/**
	 * ScrollArea.Corner — the square between the two scrollbars.
	 *
	 * It has a size only while the content overflows in the two directions. You need it only to
	 * paint that square: the scrollbars leave it free with or without this part.
	 */
	let { element = $bindable(), ...props }: ScrollAreaCornerProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as PartProps;
	const part = new CornerPart(
		own,
		useScrollAreaContext('ScrollArea.Corner'),
		OWN_PROPS,
		{ 'aria-hidden': 'true', 'data-scroll-area-corner': 'true' },
		(node) => writeBindable(own, 'element', node)
	);
	const render = browser ? clientCorner : serverDiv;
</script>

{#snippet clientCorner(part: CornerPart)}
	<div aria-hidden="true" data-scroll-area-corner="true">{@render syncedContent(part)}</div>
{/snippet}

{@render render(part)}
