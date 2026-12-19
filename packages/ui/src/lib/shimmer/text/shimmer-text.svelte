<script lang="ts" module>
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { ShimmerContext } from '../root/context.js';
	import { PART_PROPS, ShimmerPart } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'data-shimmer-text', 'data-text']);

	/**
	 * The part, which copies its text to `data-text` for a style that draws the text a second
	 * time, in a pseudo-element. The copy follows the text with a `MutationObserver`: the text
	 * comes from a snippet, which the part cannot read before it is in the page.
	 */
	class TextPart extends ShimmerPart {
		#observer: MutationObserver | null = null;

		constructor(
			props: Record<string | symbol, unknown>,
			shimmer: ShimmerContext,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, shimmer, OWN_PROPS, { 'data-shimmer-text': 'true' }, bind);
		}

		override connect(element: Element | null, from?: Element) {
			super.connect(element, from);
			this.#observer?.disconnect();
			this.#observer = null;
			const target = this.element;
			if (!target) return;
			const copy = () => {
				const text = target.textContent ?? '';
				if (target.getAttribute('data-text') !== text) target.setAttribute('data-text', text);
			};
			this.#observer = new MutationObserver(copy);
			this.#observer.observe(target, { characterData: true, childList: true, subtree: true });
			// The content renders after `connect`, or it is in the page already after hydration.
			queueMicrotask(copy);
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { ShimmerTextProps } from '../types.js';
	import { useShimmerContext } from '../root/context.js';

	/**
	 * Shimmer.Text — the text that the sweep moves over, such as "Thinking".
	 *
	 * It is a plain `<span>` in the live region of the root: a change of its text is read once.
	 * It copies its text to `data-text`, for a style that draws the text again in a
	 * pseudo-element, with `content: attr(data-text)`.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding.
	let { element = $bindable(), ...props }: ShimmerTextProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const part = new TextPart(own, useShimmerContext('Shimmer.Text'), (node) =>
		writeBindable(own, 'element', node)
	);

	const render = browser ? clientText : serverSpan;
</script>

{#snippet clientText(part: TextPart)}
	<span data-shimmer-text="true">{@render syncedContent(part)}</span>
{/snippet}

{@render render(part)}
