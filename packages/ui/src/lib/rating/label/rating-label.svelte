<script lang="ts" module>
	import { BROWSER } from 'esm-env';
	import { ElementPart } from '../../primitives/element-part.js';
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { RatingContext } from '../root/context.js';

	// The props that the label handles itself, and the attributes that it renders over a prop of
	// the same name, as its spread did. The names of Svelte too.
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'children',
		'class',
		'id',
		'onclick',
		'data-rating-label',
		'data-disabled'
	]);

	// The state of a label, on its element: the shared handler finds it there.
	const STATE = Symbol('rating label state');

	class LabelPart extends ElementPart {
		readonly ctx: RatingContext;

		constructor(props: Record<string | symbol, unknown>, ctx: RatingContext) {
			super(props, OWN_PROPS, undefined, (element) => {
				if (element) (element as HTMLElement & { [STATE]?: LabelPart })[STATE] = this;
			});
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
				class: (this.props.class as string | undefined) || (BROWSER ? undefined : ''),
				'data-rating-label': 'true',
				'data-disabled': this.ctx.isDisabled || undefined
			};
		}
	}

	// Delegated by Svelte: a label pays no listener.
	function handleClick(this: HTMLElement, event: MouseEvent) {
		const part = (this as HTMLElement & { [STATE]?: LabelPart })[STATE];
		if (!part) return;
		(part.props.onclick as ((event: MouseEvent) => void) | undefined)?.(event);
		const ctx = part.ctx;
		if (event.defaultPrevented || ctx.isDisabled) return;
		ctx.focusValue(ctx.value);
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

	registerAtSetup(
		(key) => ctx.registerLabel(key),
		() => part.id
	);

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = BROWSER ? clientLabel : serverSpan;
</script>

{#snippet clientLabel(part: LabelPart)}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<span data-rating-label="true" onclick={handleClick}>{@render syncedContent(part)}</span>
{/snippet}

{@render render(part)}
