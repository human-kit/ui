<script lang="ts" module>
	// The attributes that the output renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'for',
		'aria-live',
		'data-slider-output',
		'data-orientation',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { useSliderContext } from '../root/context.js';
	import type { SliderOutputProps, SliderOutputRenderState } from '../types.js';

	/**
	 * Slider.Output — the text of the value.
	 *
	 * It renders an `<output>` that points at the native inputs, with `aria-live="off"`: the
	 * thumbs read their own value, and a live region would read it a second time.
	 */
	let { children, class: className = '', ...restProps }: SliderOutputProps = $props();

	const ctx = useSliderContext('Slider.Output');
	const localeStore = getLocaleContext()?.locale;

	const texts = $derived(ctx.values.map((value) => ctx.formatValue(value)));
	// A range of two values is one text in the locale, "25–45", and not two texts with a dash
	// written here. More than two values are a list in the locale.
	const text = $derived.by(() => {
		if (texts.length === 1) return texts[0];
		if (texts.length === 2) return ctx.formatRange(ctx.values[0], ctx.values[1]);
		if (typeof Intl.ListFormat === 'function') {
			return new Intl.ListFormat($localeStore, { type: 'unit', style: 'short' }).format(texts);
		}
		return texts.join(', ');
	});
	const renderState = $derived<SliderOutputRenderState>({ values: ctx.values, texts, text });

	// The client renders the output without a spread (see `ElementPart`); the server renders a
	// spread. `BROWSER` is a constant of the build, read here so that a bundler drops the server
	// copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(restProps, OWN_PROPS, undefined, undefined, () => content);
	const render = BROWSER ? outputClient : outputServer;
</script>

{#snippet content()}
	{#if children}
		{@render children(renderState)}
	{:else}
		{text}
	{/if}
{/snippet}

{#snippet outputClient()}
	<output
		for={ctx.thumbInputIds.join(' ')}
		aria-live="off"
		class={host.synced(className)}
		data-slider-output="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}>{@render hostContent(host)}</output
	>
{/snippet}

{#snippet outputServer()}
	<output
		{...restProps}
		for={ctx.thumbInputIds.join(' ')}
		aria-live="off"
		class={className}
		data-slider-output="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
	>
		{@render content()}
	</output>
{/snippet}

{@render render()}
