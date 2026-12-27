<script lang="ts">
	import { useChartContext, type ChartTexts } from '../root/context.js';
	import type { ChartTooltipProps } from '../types.js';

	let {
		children,
		offset = 8,
		follow = false,
		class: className = '',
		...restProps
	}: ChartTooltipProps = $props();

	const ctx = useChartContext('Chart.Tooltip');

	let hoveredId: string | null = $state(null);
	// Where the pointer is in the plot, for a tooltip that follows it.
	let pointerX = $state(0);
	// Escape closes the tooltip until the user moves to another point.
	let dismissed = $state(false);

	// The tooltip shows the point under the pointer, or the point that has the keyboard focus.
	const id = $derived(dismissed ? null : (hoveredId ?? (ctx.focus.visible ? ctx.focus.id : null)));

	const tip = $derived.by(() => {
		const found = ctx.locate(id);
		if (!found) return null;
		const { mark, series, points, horizontal, share } = found.entry;
		const point = points[found.index];
		const anchor = ctx.anchor(mark, series, found.index);
		if (!anchor) return null;
		// A tooltip that follows the pointer goes along with it, at the height of the point under it.
		// The point that has the keyboard focus has no pointer, thus its tooltip stays at the point.
		const [left, y, texts] = anchor;
		// A mark whose points hold other values gives their texts: the scales cannot write them.
		const xText = texts?.key ?? ctx.formatX(ctx.toX(point.x));
		const yText = texts?.values.flat().join(' ').trim() ?? ctx.formatY(ctx.toY(point.y));
		// The category or the x value first, then the series and the value.
		const pair = [
			[ctx.xLabel, xText],
			[ctx.yLabel, yText]
		].map((part) => part.join(' ').trim());
		if (horizontal) pair.reverse();
		const values = texts?.values ?? [['', pair[1]]];
		// The series names the first value. A label of that value has the place, thus the series goes
		// on a line of its own before it.
		const [[label, text] = ['', '']] = values;
		const named: ChartTexts['values'] = !point.series
			? values
			: label
				? [[point.series, ''], ...values]
				: [[point.series, text], ...values.slice(1)];
		// The share of a part of a whole is in its name, thus the tooltip says it too.
		const part = share?.(point);
		return {
			point,
			x: follow && hoveredId ? pointerX : left,
			y,
			xText,
			yText,
			horizontal,
			key: texts?.key ?? pair[0],
			values: [
				...named,
				...(part ? [['', part] as [string, string]] : []),
				...ctx.marks.flatMap((mark) => mark.note?.(point) ?? [])
			]
		};
	});

	// The next point is another `tip`, but the tooltip is still open.
	const open = $derived(!!tip);

	// A move of the focus to another point opens the tooltip again. Escape after a tap only makes the
	// focus visible, and that is not a move: this looks at the id alone.
	const focusId = $derived(ctx.focus.id);
	$effect(() => {
		void focusId;
		dismissed = false;
	});

	// The point under the pointer when Escape closed the tooltip. The tooltip stays closed there: it
	// opens at another point, or when the pointer comes back.
	let closedAt: string | null = null;

	/**
	 * Closes the open tooltip, wherever the focus is. One Escape dismisses one thing: the tooltip
	 * goes before the layers under it, but not when a dialog covers the chart.
	 */
	function onEscape(event: KeyboardEvent) {
		if (event.key !== 'Escape' || event.defaultPrevented || !tip) return;
		if (ctx.plotElement?.closest('[inert]')) return;
		event.preventDefault();
		closedAt = hoveredId;
		dismissed = true;
		hoveredId = null;
	}
	$effect(() => {
		if (!open) return;
		document.addEventListener('keydown', onEscape, true);
		return () => document.removeEventListener('keydown', onEscape, true);
	});

	$effect(() => {
		const plot = ctx.plotElement;
		if (!plot) return;
		// A finger that slides to the side goes through the points, and one that slides up or down
		// scrolls the page. Without this, Android takes each slide for the page.
		plot.style.touchAction ||= 'pan-y pinch-zoom';
		// One signal removes all of the listeners.
		const controller = new AbortController();
		const on = <E extends Event>(type: string, handler: (event: E) => void, target: Node = plot) =>
			target.addEventListener(type, handler as (event: Event) => void, controller);
		const onPointer = (event: PointerEvent) => {
			const next = ctx.nearest(event.clientX, event.clientY);
			if (closedAt !== null && next === closedAt) return;
			closedAt = null;
			if (next !== hoveredId) dismissed = false;
			hoveredId = next;
			pointerX = event.clientX - plot.getBoundingClientRect().left;
		};
		on('pointermove', onPointer);
		on('pointerdown', onPointer);
		// Each tap enters too, thus a second tap at a point opens its tooltip again.
		on('pointerenter', () => (closedAt = null));
		// A finger leaves the plot when it lifts. The tooltip of a tap stays until the next tap.
		on<PointerEvent>('pointerleave', (event) => {
			if (event.pointerType !== 'touch') hoveredId = null;
		});
		// A finger that scrolls the page cancels its pointer: that is not a tap.
		on('pointercancel', () => (hoveredId = null));
		// A tap out of the plot closes the tooltip of a tap.
		on(
			'pointerdown',
			(event) => {
				if (!plot.contains(event.target as Node)) hoveredId = null;
			},
			document
		);
		return () => controller.abort();
	});

	// The figure is the containing block of the tooltip, thus the position adds the distance from
	// the padding edge of the figure to the plot. The tooltip shows only in a browser.
	// `min` and `max` are the space the tooltip stays in, from the padding edge of the figure: the
	// width of the figure, or for a tooltip that follows the pointer —which must go wherever the
	// pointer goes on a figure narrower than itself— the width of the box that would cut it. Near
	// an edge, the tooltip moves away from the point. Thus it does not make the page wider on a
	// narrow screen.
	let width = $state(0);
	const place = $derived.by(() => {
		const plot = ctx.plotElement;
		const figure = plot?.closest('figure');
		if (!tip || !plot || !figure) return [];
		const a = plot.getBoundingClientRect();
		const b = figure.getBoundingClientRect();
		const start = b.left + figure.clientLeft;
		const [min, max] = follow ? clipBounds(figure).map((x) => x - start) : [0, figure.clientWidth];
		const half = width / 2;
		return [
			Math.max(min + half, Math.min(a.left - start + tip.x, max - half)),
			a.top - b.top - figure.clientTop + tip.y - offset
		];
	});

	/**
	 * The left and the right of the nearest ancestor that cuts what overflows it, on the screen,
	 * or of the page without one.
	 */
	function clipBounds(figure: Element): [number, number] {
		for (let node = figure.parentElement; node; node = node.parentElement) {
			if (getComputedStyle(node).overflowX === 'visible') continue;
			const left = node.getBoundingClientRect().left + node.clientLeft;
			return [left, left + node.clientWidth];
		}
		return [0, document.documentElement.clientWidth];
	}

	/** The animations that CSS gives the tooltip, or none in a browser without the API. */
	const animationsOf = (node: HTMLElement): Animation[] => node.getAnimations?.() ?? [];

	/**
	 * `data-entering` while the tooltip opens, thus CSS can animate it in. The attribute goes when
	 * the animations that it starts end.
	 */
	function entering(node: HTMLElement) {
		node.setAttribute('data-entering', '');
		Promise.allSettled(animationsOf(node).map((animation) => animation.finished)).then(() =>
			node.removeAttribute('data-entering')
		);
	}

	/**
	 * `data-exiting` while the tooltip closes. It stays for as long as the animations that the
	 * attribute starts, thus CSS can animate it out. Without an animation it goes at once.
	 */
	function exiting(node: HTMLElement) {
		node.removeAttribute('data-entering');
		node.setAttribute('data-exiting', '');
		const ends = animationsOf(node).map(
			(animation) => Number(animation.effect?.getComputedTiming().endTime) || 0
		);
		return { duration: Math.max(0, ...ends) };
	}
</script>

<!--
	The screen reader reads the name of the focused point, thus the tooltip does not say it again.
	The tooltip never takes the focus and never contains a control.
-->
{#if tip}
	<div
		class={className}
		{@attach entering}
		out:exiting
		aria-hidden="true"
		data-tooltip=""
		data-series={tip.point.series || undefined}
		style:position="absolute"
		bind:offsetWidth={width}
		style:left="{place[0]}px"
		style:top="{place[1]}px"
		style:translate="-50% -100%"
		style:pointer-events="none"
		{...restProps}
	>
		{#if children}
			{@render children(tip)}
		{:else}
			<div data-tooltip-key="">{tip.key}</div>
			{#each tip.values as [label, text], i (i)}
				<div data-tooltip-value="">
					{#if label}<span data-tooltip-series="">{label}</span>{/if}
					{text}
				</div>
			{/each}
		{/if}
	</div>
{/if}
