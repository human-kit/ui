<script lang="ts" generics="P">
	import { read, type Channel } from '../internal/channel.js';
	import type { ChartValue } from '../root/context.js';
	import { baseValue, numbers, parts, paths, stats } from './model.js';
	import { refresh, watch } from './tooltip.js';
	import type { SparklineProps, SparklineShape } from './types.js';
	import { describe, messagesFor, paint, rootAttributes, valueFormat, xText } from './view.js';

	let {
		values,
		y,
		x,
		type = 'line',
		yScale,
		baseline,
		markers,
		r = 3,
		band,
		width,
		height = 20,
		yFormat,
		xFormat,
		locale,
		messages,
		tooltip = true,
		focusable = false,
		name,
		class: className = '',
		element = $bindable(),
		'aria-label': ariaLabel,
		...restProps
	}: SparklineProps<P> = $props();

	const shape: SparklineShape = $derived({ type, yScale, baseline, markers, r, band });
	const series = $derived(numbers(values, y as Channel<P, number> | undefined));
	const summary = $derived(stats(series, baseValue(shape)));
	const layers = $derived(parts(shape));
	const root = $derived(rootAttributes(type));
	const d = $derived(paths(series, summary, shape));
	const format = $derived(valueFormat(locale, yFormat));
	const texts = $derived(messagesFor(locale, messages));
	const text = $derived(describe(series, summary, shape, format, texts));
	const label = $derived(ariaLabel ?? (name ? `${name}: ${text}` : text));

	function point(index: number): [string, string] {
		const value = series[index] === null ? texts.gap : format(series[index]!);
		const channel = x as Channel<P, ChartValue> | undefined;
		const row = values?.[index];
		const at = channel === undefined || row == null ? null : read(channel, row, index);
		return [at == null ? '' : xText(locale, xFormat, at), value];
	}

	function attach(svg: SVGSVGElement) {
		if (!tooltip) return;
		return watch(svg, () => ({ values: series, shape, name, text: label, point }));
	}

	$effect(() => {
		void [series, label, shape];
		if (element) refresh(element);
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (`focusable` gives the keyboard the tooltip) -->
<svg
	bind:this={element}
	width={width ?? '100%'}
	{height}
	tabindex={focusable ? 0 : undefined}
	{...restProps}
	viewBox={root.viewBox}
	preserveAspectRatio={root.preserveAspectRatio}
	overflow={root.overflow}
	data-sparkline={root['data-sparkline']}
	data-mark={root['data-mark']}
	data-orientation={root['data-orientation']}
	class={className || undefined}
	role="img"
	aria-label={label}
	data-series={name || undefined}
	{@attach attach}
>
	{#each layers as part (part)}
		<!-- No spread: with it, each update of `d` compares all the attributes again. -->
		{@const look = paint(shape, part)}
		<path
			fill={look.fill}
			stroke={look.stroke}
			fill-opacity={look['fill-opacity']}
			stroke-width={look['stroke-width']}
			stroke-linecap={look['stroke-linecap']}
			vector-effect={look['vector-effect']}
			data-band={look['data-band']}
			data-area={look['data-area']}
			data-rule={look['data-rule']}
			data-line={look['data-line']}
			data-bar={look['data-bar']}
			data-negative={look['data-negative']}
			data-tie={look['data-tie']}
			data-point={look['data-point']}
			data-lone={look['data-lone']}
			data-marker={look['data-marker']}
			d={d[part] ?? ''}
		/>
	{/each}
</svg>
