<script lang="ts" module>
	// The attribute that the label renders itself: a prop of the same name does not replace it.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-pin-input-label',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import { usePinInputContext } from '../root/context.js';
	import type { PinInputLabelProps } from '../types.js';

	/**
	 * PinInput.Label — the accessible name of the group.
	 *
	 * It registers its id with the root, which gives it to the root element as `aria-labelledby`.
	 * It renders a `<span>` and not a `<label>`, because a `<label>` names one control and the
	 * group holds one input for each character. A press on it puts the focus on the first cell
	 * that is open, as a `<label>` would.
	 */
	let {
		children,
		class: className,
		id: idProp,
		onclick,
		...restProps
	}: PinInputLabelProps = $props();

	const ctx = usePinInputContext('PinInput.Label');
	const id = $derived(idProp ?? `${ctx.rootId}-label`);

	registerAtSetup(
		(key) => ctx.registerLabel(key),
		() => id
	);

	let labelRef: HTMLSpanElement | null = $state(null);

	// The props of the consumer go to the element by hand instead of with a spread, which brings
	// a large part of the runtime of Svelte into the bundle (see `syncRest`). The template reads
	// `sync` in its one effect, which runs again once the element is bound.
	const rest: RestOwner & { readonly sync: undefined } = {
		rest: null,
		get sync() {
			if (labelRef) syncRest(rest, labelRef, restProps, OWN_PROPS);
			return undefined;
		}
	};

	// The setter of `bind:this`, in place of an effect.
	function bindElement(node: HTMLSpanElement | null) {
		labelRef = node;
		if (!node) stopRest(rest);
	}

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLSpanElement }) {
		onclick?.(event);
		if (event.defaultPrevented || ctx.isDisabled) return;
		ctx.focusCell(ctx.value.length, 'pointer');
	}

	// `BROWSER` is a constant of the build, read here so that a bundler drops the server copy.
	const render = BROWSER ? labelClient : labelServer;
</script>

{#snippet labelClient()}
	<!-- A click on the label focuses the next cell, as a native label does; the keyboard reaches the cells directly. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<span
		bind:this={() => labelRef, bindElement}
		id={rest.sync ?? id}
		class={className}
		data-pin-input-label="true"
		data-disabled={ctx.isDisabled || undefined}
		onclick={handleClick}
	>
		{@render children?.()}
	</span>
{/snippet}

{#snippet labelServer()}
	<span
		{...restProps}
		{id}
		class={className}
		data-pin-input-label="true"
		data-disabled={ctx.isDisabled || undefined}
	>
		{@render children?.()}
	</span>
{/snippet}

{@render render()}
