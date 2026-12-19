<script lang="ts" module>
	import { browser } from '../../internal/environment.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { RatingContext } from '../root/context.js';

	// The props that the label handles itself, and the attributes that it renders over a prop of
	// the same name, as its spread did. The names of Svelte are not in its rest props.
	const OWN_PROPS = new Set<string | symbol>([
		'children',
		'class',
		'id',
		'onclick',
		'data-rating-label',
		'data-disabled'
	]);

	class LabelPart extends ElementPart {
		readonly ctx: RatingContext;

		constructor(props: Record<string | symbol, unknown>, ctx: RatingContext) {
			super(props, OWN_PROPS);
			this.ctx = ctx;
		}

		get id() {
			return (this.props.id as string | undefined) ?? `${this.ctx.rootId}-label`;
		}

		override get attributes() {
			return {
				id: this.id,
				// As Svelte renders a `class`: no attribute on the client for an empty class, and an
				// empty one on the server.
				class: (this.props.class as string | undefined) || (browser ? undefined : ''),
				'data-rating-label': 'true',
				'data-disabled': this.ctx.isDisabled || undefined
			};
		}
	}
</script>

<script lang="ts">
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { useRatingContext } from '../root/context.js';
	import type { RatingLabelProps } from '../types.js';

	/**
	 * Rating.Label — the accessible name of the rating.
	 *
	 * It registers its id with the root, which gives it to the root element as `aria-labelledby`.
	 * It renders a `<span>` and not a `<label>`, because a `<label>` names one control and a
	 * radio group is a set of them. A press on it puts the focus on the rating.
	 */
	let props: RatingLabelProps = $props();

	const ctx = useRatingContext('Rating.Label');
	// svelte-ignore state_referenced_locally
	const part = new LabelPart(props as Record<string | symbol, unknown>, ctx);

	// Delegated by Svelte: a label pays no listener of its own.
	function handleClick(event: MouseEvent) {
		(props.onclick as ((event: MouseEvent) => void) | undefined)?.(event);
		if (event.defaultPrevented || ctx.isDisabled) return;
		ctx.focusValue(ctx.value);
	}

	registerAtSetup(
		(key) => ctx.registerLabel(key),
		() => part.id
	);

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = browser ? clientLabel : serverSpan;
</script>

{#snippet clientLabel(part: LabelPart)}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<span data-rating-label="true" onclick={handleClick}>{@render syncedContent(part)}</span>
{/snippet}

{@render render(part)}
