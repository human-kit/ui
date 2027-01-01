<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-slider-label',
		'data-orientation',
		'data-disabled'
	]);

	/** The label element, and the registration of its id, which follows the template effect. */
	class LabelPart extends ElementPart {
		readonly #follow: () => void;

		constructor(
			props: Record<string | symbol, unknown>,
			children: () => Snippet | undefined,
			follow: () => void
		) {
			super(props, OWN_PROPS, undefined, undefined, children);
			this.#follow = follow;
		}

		override get sync(): undefined {
			this.#follow();
			return super.sync;
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import { useSliderContext } from '../root/context.js';
	import type { SliderLabelProps } from '../types.js';

	/**
	 * Slider.Label — the accessible name of the slider.
	 *
	 * It registers its id with the root, which gives it to the group element as `aria-labelledby`,
	 * and each thumb points at it too. It renders a `<span>` and not a `<label>`, because a
	 * `<label>` names one control and a range has more than one thumb. A press on it puts the
	 * focus on the first thumb, as a `<label>` would.
	 */
	let {
		children,
		class: className,
		id: idProp,
		onclick,
		...restProps
	}: SliderLabelProps = $props();

	const ctx = useSliderContext('Slider.Label');
	const getId = () => idProp ?? `${ctx.rootId}-label`;

	// Registered at setup, so that the root names the group at its first render, and again from
	// the template effect of the label when the id changes: no effect of its own.
	let registeredId = untrack(getId);
	let unregister = ctx.registerLabel(registeredId);
	function followId() {
		const id = getId();
		if (id === registeredId) return;
		untrack(() => {
			unregister();
			registeredId = id;
			unregister = ctx.registerLabel(id);
		});
	}
	onDestroy(() => unregister());

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLSpanElement }) {
		onclick?.(event);
		if (event.defaultPrevented || ctx.isDisabled) return;
		ctx.focusThumb(0, 'pointer');
	}

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `browser` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new LabelPart(restProps, () => children, followId);
	// The template reads `sync` as a property (`sync ?? value`), not through a method call: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = browser ? partClient : partServer;
</script>

{#snippet partClient()}
	<!-- The thumb is the control: a click on the label only moves the focus to it, and the
		keyboard reaches the thumb directly. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<span
		id={idProp ?? `${ctx.rootId}-label`}
		class={host.sync ?? className ?? ''}
		data-slider-label="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		onclick={handleClick}
	>
		{@render hostContent(host)}
	</span>
{/snippet}

{#snippet partServer()}
	<span
		{...restProps}
		id={getId()}
		class={className ?? ''}
		data-slider-label="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		onclick={handleClick}
	>
		{@render children?.()}
	</span>
{/snippet}

{@render render()}
