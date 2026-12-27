<script lang="ts">
	import { untrack } from 'svelte';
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
		position === 'bottom'
			? ctx.height - ctx.margin.bottom
			: position === 'top'
				? ctx.margin.top
				: position === 'left'
					? ctx.margin.left
					: ctx.width - ctx.margin.right
	);
	const reach = $derived(tickSize + tickPadding);

	// The space for the labels before the first measure: on the server, and at the first frame.
	// The measure replaces it, thus the first values of the props are enough.
	const registration = untrack(() => {
		const estimate = horizontal ? 24 : 40;
		return ctx.reserve({ [position]: label ? estimate + 18 : estimate });
	});
	$effect(() => registration.unregister);

	let group: SVGGElement | null = $state(null);
	let ticksGroup: SVGGElement | null = $state(null);
	// The size of the tick labels across the axis. The axis label goes after it.
	let depth = $state(untrack(() => (horizontal ? 16 : 32)));

	// Two names of categories must not touch: then the axis shows only one of `every` ticks.
	let every = $state(1);

	// A web font that loads after the first measure changes the size of the labels.
	let measures = $state(0);
	$effect(() => {
		const set = document.fonts;
		if (!set) return;
		const remeasure = () => measures++;
		set.addEventListener('loadingdone', remeasure);
		void set.ready.then(remeasure);
		return () => set.removeEventListener('loadingdone', remeasure);
	});

	$effect(() => {
		// Measure again after each change of the ticks, the label, the position and the fonts.
		void [ticks, label, offset, range, measures];
		if (!group || !ticksGroup) return;
		// Another part can change the width or a margin in this pass of effects. The page then still
		// shows the last range, and its labels say nothing about this one: measure again after the
		// page has it.
		const c = horizontal ? 'x' : 'y';
		if (!group.querySelector(`[${c}1="${range[0]}"][${c}2="${range[1]}"]`)) {
			measures++;
			return;
		}
		let step = 1;
		const texts = ticksGroup.querySelectorAll('text');
		if ((horizontal ? ctx.xScale : ctx.yScale).kind === 'band' && texts[0]) {
			const { transform, rotate, fontSize } = getComputedStyle(texts[0]);
			// Names that the CSS of the consumer turns can have room that their boxes do not show.
			if (transform === 'none' && (rotate || 'none') === 'none') {
				// Side by side, two names need the space of a letter between them. One above the
				// other, they need the size of the font: the box of a line is higher than its letters.
				const sizes = Array.from(texts, (text) =>
					horizontal ? text.getBBox().width + 4 : parseFloat(fontSize)
				);
				// The smallest step with which no two names that show are too near.
				const near = (size: number, i: number) =>
					i >= step &&
					i % step === 0 &&
					(size + sizes[i - step]) / 2 >
						Math.abs(ticks[i].position - ticks[i - step].position) + 0.5;
				while (sizes.some(near)) step++;
			}
		}
		every = step;
		const tickBox = ticksGroup.getBBox();
		depth = horizontal ? tickBox.height : tickBox.width;
		const box = group.getBBox();
		// A linear y range runs up and a band y range runs down: use the lower end as the start.
		const [start, end] = [Math.min(range[0], range[1]), Math.max(range[0], range[1])];
		const before = horizontal ? start - box.x : start - box.y;
		const after = horizontal ? box.x + box.width - end : box.y + box.height - end;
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
	const dy = $derived(position === 'bottom' ? '0.71em' : position === 'top' ? '0' : '0.32em');
	// The label of a date can have a second line. A vertical axis has the two on one line.
	const dates = $derived((horizontal ? ctx.xScale : ctx.yScale).kind === 'time');
	const lines = (label: string) =>
		!dates ? [label] : horizontal ? label.split('\n') : [label.replace('\n', ' ')];
	const secondLines = $derived(ticks.filter(({ label }) => lines(label)[1]));
</script>

<g
	bind:this={group}
	class={className}
	aria-hidden="true"
	data-axis={position}
	transform={horizontal ? `translate(0,${offset})` : `translate(${offset},0)`}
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
	<g bind:this={ticksGroup}>
		{#each ticks as tick, i (tick.value)}
			<g
				data-tick=""
				visibility={i % every ? 'hidden' : undefined}
				transform={horizontal ? `translate(${tick.position},0)` : `translate(0,${tick.position})`}
			>
				<line
					stroke="currentColor"
					x2={horizontal ? 0 : sign * tickSize}
					y2={horizontal ? sign * tickSize : 0}
				/>
				<text
					x={horizontal ? 0 : sign * reach}
					y={horizontal ? sign * reach : 0}
					{dy}
					text-anchor={horizontal ? 'middle' : sign > 0 ? 'start' : 'end'}
					>{lines(tick.label)[0]}</text
				>
			</g>
		{/each}
		{#each secondLines as { value, position: x, label } (value)}
			<text {x} y={sign * reach} dy={sign > 0 ? '1.91em' : '-1.2em'} text-anchor="middle"
				>{lines(label)[1]}</text
			>
		{/each}
	</g>
	{#if label}
		{@const middle = (range[0] + range[1]) / 2}
		{@const distance = sign * (reach + depth + labelGap)}
		<text
			data-axis-label=""
			text-anchor="middle"
			dy={sign > 0 ? '0.71em' : '0'}
			transform={horizontal
				? `translate(${middle},${distance})`
				: `translate(${distance},${middle}) rotate(-90)`}>{label}</text
		>
	{/if}
</g>
