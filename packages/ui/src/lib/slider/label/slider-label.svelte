<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-slider-label',
		'data-orientation',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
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
		class: className = '',
		id: idProp,
		onclick,
		...restProps
	}: SliderLabelProps = $props();

	const ctx = useSliderContext('Slider.Label');
	const id = $derived(idProp ?? `${ctx.rootId}-label`);

	registerAtSetup(
		(key) => ctx.registerLabel(key),
		() => id
	);

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLSpanElement }) {
		onclick?.(event);
		if (event.defaultPrevented || ctx.isDisabled) return;
		ctx.focusThumb(0, 'pointer');
	}

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(restProps, OWN_PROPS, undefined, undefined, () => children);
	const render = BROWSER ? partClient : partServer;
</script>

{#snippet partClient()}
	<!-- The thumb is the control: a click on the label only moves the focus to it, and the
		keyboard reaches the thumb directly. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<span
		{id}
		class={host.synced(className)}
		data-slider-label="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		onclick={handleClick}>{@render hostContent(host)}</span
	>
{/snippet}

{#snippet partServer()}
	<span
		{...restProps}
		{id}
		class={className}
		data-slider-label="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		onclick={handleClick}
	>
		{@render children?.()}
	</span>
{/snippet}

{@render render()}
