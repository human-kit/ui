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
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { fromStore } from 'svelte/store';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { useSliderContext } from '../root/context.js';
	import type { SliderOutputProps, SliderOutputRenderState } from '../types.js';

	/**
	 * Slider.Output — the text of the value.
	 *
	 * It renders an `<output>` that points at the native inputs, with `aria-live="off"`: the
	 * thumbs read their own value, and a live region would read it a second time.
	 */
	let { children, class: className, ...restProps }: SliderOutputProps = $props();

	const ctx = useSliderContext('Slider.Output');
	// Read through `fromStore` rather than `$store`, which costs every instance an effect.
	const localeStore = getLocaleContext()?.locale;
	const locale = localeStore ? fromStore(localeStore) : undefined;

	const texts = $derived(ctx.values.map((value) => ctx.formatValue(value)));
	// A range of two values is one text in the locale, "25–45", and not two texts with a dash
	// written here. More than two values are a list in the locale.
	const text = $derived.by(() => {
		// One value does not need the list of texts.
		if (ctx.values.length === 1) return ctx.formatValue(ctx.values[0]);
		if (ctx.values.length === 2) return ctx.formatRange(ctx.values[0], ctx.values[1]);
		if (typeof Intl.ListFormat === 'function') {
			return new Intl.ListFormat(locale?.current, { type: 'unit', style: 'short' }).format(texts);
		}
		return texts.join(', ');
	});
	const renderState = $derived<SliderOutputRenderState>({ values: ctx.values, texts, text });

	// The client renders the output without a spread (see `ElementPart`); the server renders a
	// spread. `browser` is a constant of the build, read here so that a bundler drops the server
	// copy.
	// svelte-ignore state_referenced_locally
	// Two snippets rather than an `{#if children}`, a block per output: `hostContent` renders the
	// other one if `children` comes or goes.
	const host = new ElementPart(restProps, OWN_PROPS, undefined, undefined, () =>
		children ? custom : plain
	);
	// The template reads `sync` as a property (`sync ?? value`), not through a method call: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = browser ? outputClient : outputServer;
</script>

{#snippet plain()}{text}{/snippet}

{#snippet custom()}{@render children?.(renderState)}{/snippet}

{#snippet outputClient()}
	<output
		for={ctx.thumbInputIds.join(' ')}
		aria-live="off"
		class={host.sync ?? className ?? ''}
		data-slider-output="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
	>
		{@render hostContent(host)}
	</output>
{/snippet}

{#snippet outputServer()}
	<output
		{...restProps}
		for={ctx.thumbInputIds.join(' ')}
		aria-live="off"
		class={className ?? ''}
		data-slider-output="true"
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
	>
		{@render (children ? custom : plain)()}
	</output>
{/snippet}

{@render render()}
