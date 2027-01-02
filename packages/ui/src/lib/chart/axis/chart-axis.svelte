<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { textWidth } from '../internal/text-width.js';
	import { useChartContext } from '../root/context.js';
	import type { ChartAxisProps } from '../types.js';

	let {
		position = 'bottom',
		label: labelProp,
		tickSize = 6,
		tickPadding = 3,
		class: className = ''
	}: ChartAxisProps = $props();

	const ctx = useChartContext('Chart.Axis');

	const horizontal = $derived(position === 'bottom' || position === 'top');
	// The direction of the ticks: away from the plot.
	const sign = $derived(position === 'bottom' || position === 'right' ? 1 : -1);
	const ticks = $derived(horizontal ? ctx.xTicks : ctx.yTicks);
	// Without a label of its own, the axis shows the label of its channel.
	const label = $derived(labelProp ?? (horizontal ? ctx.xLabel : ctx.yLabel));
	const range = $derived(horizontal ? ctx.xScale.range : ctx.yScale.range);
	const offset = $derived(
		sign > 0 ? (horizontal ? ctx.height : ctx.width) - ctx.margin[position] : ctx.margin[position]
	);
	const reach = () => tickSize + tickPadding;
	/** A place along the axis and across it, as x and y. */
	const place = (along: number, across: number) => (horizontal ? [along, across] : [across, along]);
	// The end of a tick, and the start of its text, as x and y. They are the same for all of the ticks.
	const ends = $derived([...place(0, sign * tickSize), ...place(0, sign * reach())]);

	// The space for the labels before the first measure: on the server, and at the first frame.
	// The measure replaces it, thus the first values of the props are enough.
	const registration = untrack(() => {
		// The guess of the server is better than the estimate.
		if (!browser) {
			ctx.server?.guide(position, reach(), label);
			return ctx.reserve({});
		}
		const estimate = horizontal ? 24 : 40;
		return ctx.reserve({ [position]: label ? estimate + 18 : estimate });
	});
	$effect(() => registration.unregister);

	let group: SVGGElement;
	let ticksGroup: SVGGElement;
	// The width of each label at the last measure, for a scale that leaves out labels that touch.
	// Another font, or another size of the text at a breakpoint, changes the width of the first one.
	let widths: Map<string, number> | undefined;
	// The size of the tick labels across the axis. The axis label goes after it.
	let depth = $state.raw(untrack(() => (horizontal ? 16 : 32)));

	// Two names of categories must not touch: then the axis shows only one of `every` ticks.
	let every = $state.raw(1);

	// A web font that loads after the first measure changes the size of the labels. The event comes
	// for each font, also for one that the labels start to load. `document.fonts.ready` says the
	// same, but to read it makes the browser do a layout.
	let measures = $state.raw(0);
	$effect(() => {
		const set = document.fonts;
		const remeasure = () => measures++;
		set?.addEventListener('loadingdone', remeasure);
		return () => set?.removeEventListener('loadingdone', remeasure);
	});

	$effect(() => {
		// Measure again after each change of the ticks, the label, the position and the fonts. The
		// label moves with the depth of the ticks.
		void [ticks, label && depth, offset, range, measures];
		// Without values there is nothing to measure. The axis keeps its space for the next ones. Until
		// the width is known, CSS scales the texts, and the box of their group would have that scale.
		if (!ticks[0] || ctx.fluid) return;
		// Another part can change the width or a margin in this pass of effects. The page then still
		// shows the last range: measure after the next one is there.
		const c = horizontal ? 'x' : 'y';
		if (!group.querySelector(`[${c}1="${range[0]}"][${c}2="${range[1]}"]`)) return void measures++;
		const band = (horizontal ? ctx.xScale : ctx.yScale).kind === 'band';
		// Names that the CSS of the consumer turns can have room that their lengths and boxes do not
		// show, thus all of them stay.
		const style = band ? getComputedStyle(ticksGroup.querySelector('text')!) : undefined;
		const turned = !!style && (style.transform !== 'none' || (style.rotate || 'none') !== 'none');
		let step = 1;
		if (horizontal && ctx.xScale.isStale) {
			// A band scale leaves out the ticks whose labels would touch, thus the grid has the same.
			if (turned) {
				// The names turned after the scale left some out.
				if (widths) {
					ctx.labelWidths = widths = undefined;
					return void measures++;
				}
			} else if (
				ctx.xScale.isStale(
					ticks,
					widths,
					// Without a width from before, the result is not a number, and `isStale` finds the missing width.
					Math.abs(
						(widths?.get(ticks[0]?.label) as number) -
							(ticksGroup.querySelector('text')?.getComputedTextLength() as number)
					) > 0.5
				)
			) {
				const shown = ticks;
				ctx.labelWidths = widths = new Map(
					[...ticksGroup.querySelectorAll('text')].map((text) => [
						text.textContent!,
						text.getComputedTextLength()
					])
				);
				// The labels that show are other ones: measure their boxes after they are on the page.
				if (ticks !== shown) return void measures++;
			}
		} else if (band && !turned) {
			// The categories of a vertical axis: the axis hides the names that would touch.
			const texts = ticksGroup.querySelectorAll('text');
			// Side by side, two names need the space of a letter between them. One above the other,
			// they need the size of the font: the box of a line is higher than its letters.
			const sizes = Array.from(texts, (text) =>
				horizontal ? text.getBBox().width + 4 : parseFloat(style!.fontSize)
			);
			// The smallest step with which no two names that show are too near.
			const near = (size: number, i: number) =>
				i >= step &&
				i % step === 0 &&
				(size + sizes[i - step]) / 2 > Math.abs(ticks[i].position - ticks[i - step].position) + 0.5;
			while (sizes.some(near)) step++;
		}
		every = step;
		const tickBox = ticksGroup.getBBox();
		depth = horizontal ? tickBox.height : tickBox.width;
		const box = group.getBBox();
		// A linear y range runs up and a band y range runs down: the lower end is the start.
		const before = Math.min(...range) - (horizontal ? box.x : box.y);
		const after = (horizontal ? box.x + box.width : box.y + box.height) - Math.max(...range);
		const across =
			sign > 0
				? horizontal
					? box.y + box.height
					: box.x + box.width
				: -(horizontal ? box.y : box.x);
		registration.update(
			horizontal
				? { [position]: across, left: before, right: after }
				: { [position]: across, top: before, bottom: after }
		);
	});

	const labelGap = 6;
	// How far the labels of the ticks go from the axis, until the measure: a server cannot measure.
	const guessedDepth = () =>
		reach() + (horizontal ? 10 : Math.max(0, ...ticks.map(({ label }) => textWidth(label))));
	const dy = $derived(position === 'bottom' ? '0.71em' : position === 'top' ? '0' : '0.32em');
	// The label of a date can have a second line. A vertical axis has the two on one line.
	const dates = $derived((horizontal ? ctx.xScale : ctx.yScale).kind === 'time');
	const lines = (label: string) =>
		!dates ? [label] : horizontal ? label.split('\n') : [label.replace('\n', ' ')];
	const secondLines = $derived(ticks.filter(({ label }) => lines(label)[1]));
</script>

<!--
	The anchor of a text is at its start or its end, and the direction of the page moves these. The
	place of a label depends on its axis only, thus the direction is fixed.
-->
<g
	{@attach (node: SVGGElement) => {
		group = node;
	}}
	class={className}
	aria-hidden="true"
	data-axis={position}
	direction="ltr"
	transform="translate({place(0, offset)})"
	fill="currentColor"
>
	<line
		data-axis-line=""
		stroke="currentColor"
		x1={horizontal ? range[0] : 0}
		x2={horizontal ? range[1] : 0}
		y1={horizontal ? 0 : range[0]}
		y2={horizontal ? 0 : range[1]}
	/>
	<g
		{@attach (node: SVGGElement) => {
			ticksGroup = node;
		}}
	>
		{#each ticks as tick, i (tick.value)}
			<g
				data-tick=""
				visibility={i % every ? 'hidden' : undefined}
				transform={horizontal ? `translate(${tick.position},0)` : `translate(0,${tick.position})`}
			>
				<line stroke="currentColor" x2={ends[0]} y2={ends[1]} />
				<text
					x={ends[2]}
					y={ends[3]}
					{dy}
					style:transform-origin={ctx.origin(ends[2], ends[3])}
					text-anchor={horizontal ? 'middle' : sign > 0 ? 'start' : 'end'}
				>
					{lines(tick.label)[0]}
				</text>
			</g>
		{/each}
		{#each secondLines as { value, position: x, label } (value)}
			<text
				{x}
				y={ends[3]}
				dy={sign > 0 ? '1.91em' : '-1.2em'}
				text-anchor="middle"
				style:transform-origin={ctx.origin(x, ends[3])}
			>
				{lines(label)[1]}
			</text>
		{/each}
	</g>
	{#if label}
		{@const middle = (range[0] + range[1]) / 2}
		{@const distance = sign * (reach() + (browser ? depth : guessedDepth()) + labelGap)}
		<text
			data-axis-label=""
			text-anchor="middle"
			dy={sign > 0 ? '0.71em' : '0'}
			transform="translate({place(middle, distance)}){horizontal ? '' : ' rotate(-90)'}"
			style:transform-origin={horizontal ? ctx.origin(middle, distance) : undefined}
		>
			{label}
		</text>
	{/if}
</g>
