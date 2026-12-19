<script lang="ts" module>
	// The attribute that the label renders itself: a prop of the same name does not replace it.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set(['data-label-root']);
</script>

<script lang="ts">
	import { browser } from '../internal/environment.js';
	import type { HTMLLabelAttributes } from 'svelte/elements';
	import { stopRest, syncRest, type RestOwner } from '../primitives/rest-props.svelte.js';
	import type { ClassValue } from '../utils/cn.js';

	type LabelProps = HTMLLabelAttributes & {
		class?: ClassValue;
		/** Bindable reference to the rendered label element. */
		element?: HTMLLabelElement | null;
	};

	let {
		class: className,
		children,
		element = $bindable<HTMLLabelElement | null>(null),
		onmousedown: onMouseDownExternal,
		...props
	}: LabelProps = $props();

	let labelRef: HTMLLabelElement | null = $state(null);

	// The props of the consumer (`for` among them) go to the element by hand instead of with a
	// spread, which brings a large part of the runtime of Svelte into the bundle (see
	// `syncRest`). The template reads `sync` in its one effect, which runs again once the element
	// is bound.
	const rest: RestOwner & { readonly sync: undefined } = {
		rest: null,
		get sync() {
			if (labelRef) syncRest(rest, labelRef, props, OWN_PROPS);
			return undefined;
		}
	};

	// The setter of `bind:this`, in place of an effect.
	function bindElement(node: HTMLLabelElement | null) {
		labelRef = node;
		element = node;
		if (!node) stopRest(rest);
	}

	// Double-clicking a label should activate/focus its control, not start a
	// text selection on the label text (`event.detail > 1` marks repeat clicks).
	function handleMouseDown(event: MouseEvent & { currentTarget: EventTarget & HTMLLabelElement }) {
		if (event.detail > 1) {
			event.preventDefault();
		}
		onMouseDownExternal?.(event);
	}

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? labelClient : labelServer;
</script>

{#snippet labelClient()}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<label
		bind:this={() => labelRef, bindElement}
		data-label-root={rest.sync ?? 'true'}
		class={className}
		onmousedown={handleMouseDown}
	>
		{@render children?.()}
	</label>
{/snippet}

{#snippet labelServer()}
	<label {...props} data-label-root="true" class={className}>
		{@render children?.()}
	</label>
{/snippet}

{@render render()}
