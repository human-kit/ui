<script lang="ts">
	import { untrack } from 'svelte';
	import { drawingOf } from '../internal/drawing.js';
	import { onResize } from '../internal/resize.js';
	import {
		useChartContext,
		type ChartPoint,
		type ChartTexts,
		type ChartTooltipPoint
	} from '../root/context.js';
	import type { ChartTooltipProps } from '../types.js';
	import { isDismissKey } from '../../internal/composition.js';

	let {
		children,
		mode = 'point',
		offset = 8,
		follow = false,
		class: className = '',
		...restProps
	}: ChartTooltipProps = $props();

	const ctx = useChartContext('Chart.Tooltip');

	let hoveredId: string | null = $state.raw(null);
	// Where the pointer is in the plot, for a tooltip that follows it.
	let pointerX = $state.raw(0);
	// The last event of a finger, or `null` for a pointer that hides nothing.
	let finger: PointerEvent | null = $state.raw(null);
	// Escape closes the tooltip until the user moves to another point.
	let dismissed = $state.raw(false);

	// The tooltip shows the point under the pointer, or the point that has the keyboard focus.
	const id = $derived(dismissed ? null : (hoveredId ?? (ctx.focus.visible ? ctx.focus.id : null)));

	// `mode="x"` shows one row of the data table, for a first mark that has rows. A mark that only
	// adds notes has no points, thus it does not decide.
	const first = $derived(ctx.marks.find((mark) => !mark.note));
	const row = $derived(mode === 'x' && !!first?.row);
	// Horizontal bars have their categories on the y axis.
	const flat = $derived(row && !!first?.horizontal?.());
	const scale = $derived(flat ? ctx.yScale : ctx.xScale);
	/** The value of a point on the axis of the rows. */
	const keyOf = (point: ChartPoint) => (flat ? ctx.toY(point.y) : ctx.toX(point.x));
	/** The text of the x or the y value of a point. */
	const textOf = (point: ChartPoint, ofX: boolean) =>
		ofX ? ctx.formatX(ctx.toX(point.x)) : ctx.formatY(ctx.toY(point.y));

	/** The id of a point of the nearest row, at any distance: the nearest point in that row. */
	function nearestInRow(px: number, py: number) {
		let best: string | null = null;
		let least = Infinity;
		// The scale is read once, not once for each point.
		const [place, along] = [scale, flat ? py : px];
		for (const { mark, series, points } of ctx.entries) {
			points.forEach((point, index) => {
				const away = Math.abs(place(keyOf(point)) - along);
				// Most of the points are in a row that is farther away.
				if (away > least) return;
				const [x, y] = ctx.anchor(mark, series, index) ?? [NaN, NaN];
				// The distance across the axis is so small that it decides only in one row.
				const distance = away + Math.abs(flat ? x - px : y - py) / 1e6;
				if (distance < least) [best, least] = [ctx.pointId(mark, series, index), distance];
			});
		}
		return best;
	}

	type Line = [label: string, text: string, series?: string, active?: boolean];
	const notesOf = (point: ChartPoint) => ctx.marks.flatMap((mark) => mark.note?.(point) ?? []);

	const tip = $derived.by(() => {
		const found = ctx.locate(id);
		if (!found) return null;
		const { mark, series, points, horizontal, share } = found.entry;
		const point = points[found.index];
		const anchor = ctx.anchor(mark, series, found.index);
		if (!anchor) return null;
		// The points of the row, one for each series, in the order of the legend. Two marks can have
		// one series, as a line on an area: the first one gives the value.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const inRow = new Map<string, ChartPoint>();
		const key = keyOf(point);
		for (const p of row ? ctx.entries.flatMap((entry) => entry.points) : [point]) {
			if (p === point || (keyOf(p) === key && !inRow.has(p.series))) inRow.set(p.series, p);
		}
		// A tooltip that follows the pointer goes along with it, at the height of the point under it.
		// The point that has the keyboard focus has no pointer, thus its tooltip stays at the point.
		const [left, y, texts] = anchor;
		// A mark whose points hold other values gives their texts: the scales cannot write them.
		const xText = texts?.key ?? textOf(point, true);
		const yText = texts?.values.flat().join(' ').trim() ?? textOf(point, false);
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
			values: [...named, ...(part ? [['', part] as [string, string]] : []), ...notesOf(point)],
			points: [...inRow.values()].map((p): ChartTooltipPoint => ({
				point: p,
				text: textOf(p, horizontal),
				notes: notesOf(p),
				active: p === point && !hoveredId
			}))
		};
	});

	const rule = $derived(
		tip && row && !ctx.marks.some((mark) => mark.row === 'bar') ? scale(keyOf(tip.point)) : null
	);
	$effect(() => {
		const plot = ctx.plotElement;
		if (rule === null || !plot) return;
		const line = document.createElementNS(plot.namespaceURI, 'line');
		const [y1, y2] = ctx.yScale.range;
		for (const [name, value] of Object.entries({
			'data-tooltip-rule': '',
			'aria-hidden': true,
			stroke: 'currentColor',
			'pointer-events': 'none',
			x1: rule,
			x2: rule,
			y1,
			y2
		})) {
			line.setAttribute(name, `${value}`);
		}
		// Behind the marks, but over the fills of an area: a fill hides what is behind it.
		const fill = [...plot.querySelectorAll('[data-area]')].pop();
		if (fill) fill.after(line);
		else plot.prepend(line);
		return () => line.remove();
	});

	// A tooltip that closes shows its last point until its animations end. The `out:` directive of
	// Svelte does this too, but it adds about 1 kB of the transition engine to each application.
	let last: typeof tip = null;
	let closed: typeof tip = $state.raw(null);
	const shown = $derived(tip ? (last = tip) : last === closed ? null : last);
	// The next point is another `tip`, but the tooltip is still open.
	const open = $derived(!!tip);

	// A move of the focus to another point opens the tooltip again. Escape after a tap only makes the
	// focus visible, and that is not a move: this looks at the id alone. After a move with the
	// keyboard, the tooltip leaves the point of a pointer that rests on the plot.
	const focusId = $derived(ctx.focus.id);
	$effect(() => {
		void focusId;
		dismissed = false;
		if (untrack(() => ctx.focus.visible)) hoveredId = null;
	});

	/** Listens to the page of the plot. It returns the function that stops it. */
	function onPage<E extends Event>(type: string, handler: (event: E) => void, capture = false) {
		const page = ctx.plotElement!.ownerDocument;
		page.addEventListener(type, handler as (event: Event) => void, capture);
		return () => page.removeEventListener(type, handler as (event: Event) => void, capture);
	}

	// What the box under the pointer showed when Escape closed it. The box stays closed there: it
	// opens at another point, or when the pointer comes back.
	let closedAt: number | string | null = null;
	/** What the box of a point shows: the point, or its row. */
	function contentOf(id: string | null) {
		const found = row && ctx.locate(id);
		return found ? keyOf(found.entry.points[found.index]) : id;
	}

	/**
	 * Closes the open tooltip, wherever the focus is. One Escape dismisses one thing: the tooltip
	 * goes before the layers under it, but not when a dialog covers the chart.
	 */
	function onEscape(event: KeyboardEvent) {
		if (!isDismissKey(event) || event.defaultPrevented || !tip) return;
		if (ctx.plotElement!.closest('[inert]')) return;
		event.preventDefault();
		closedAt = contentOf(hoveredId);
		dismissed = true;
		hoveredId = null;
	}

	$effect(() => {
		const plot = ctx.plotElement;
		if (!plot) return;
		// A finger that slides to the side goes through the points, and one that slides up or down
		// scrolls the page. Without this, Android takes each slide for the page.
		plot.style.touchAction ||= 'pan-y pinch-zoom';
		// One signal removes all of the listeners.
		const controller = new AbortController();
		const on = <E extends Event>(type: string, handler: (event: E) => void) =>
			plot.addEventListener(type, handler as (event: Event) => void, controller);
		const onPointer = (event: PointerEvent) => {
			const [left, top, size] = drawingOf(ctx);
			const x = (event.clientX - left) / size;
			const next = row
				? nearestInRow(x, (event.clientY - top) / size)
				: ctx.nearest(event.clientX, event.clientY);
			if (closedAt !== null && contentOf(next) === closedAt) return;
			closedAt = null;
			if (next !== hoveredId) dismissed = false;
			hoveredId = next;
			pointerX = x;
			finger = event.pointerType === 'touch' ? event : null;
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
		return () => controller.abort();
	});

	// A tap out of the plot closes the tooltip of a tap. A page can have many charts, thus each one
	// listens to the page only while it needs it. In a shadow root, the target of the event is the host.
	const hovered = $derived(hoveredId !== null);
	$effect(() => {
		const plot = ctx.plotElement;
		if (!hovered || !plot) return;
		return onPage('pointerdown', (event) => {
			if (!event.composedPath().includes(plot)) hoveredId = null;
		});
	});

	// Two numbers, not an array: a tooltip that opens again with the same size then changes nothing.
	let width = $state.raw(0);
	let height = $state.raw(0);
	// The figure and the boxes around it that can cut the tooltip, while it is open.
	let clips: Element[] | undefined;
	// The side of the point that the tooltip is on: 0 above, 1 below, 2 right and 3 left.
	let side = 0;
	// The point of the last place, and the side before it.
	let placed: ChartPoint | undefined;
	let before = 0;
	let element: HTMLElement | undefined;
	// The place of a tooltip that closes does not change.
	let spot: number[] = [];

	/**
	 * Sets an attribute for CSS, and calls `done` when the animations that it starts end. Without
	 * an animation, or in a browser without the API, that is at once.
	 */
	function animate(node: HTMLElement, attribute: string, done: () => void) {
		node.setAttribute(attribute, '');
		const animations = node.getAnimations?.() ?? [];
		if (!animations.length) return done();
		Promise.allSettled(animations.map((animation) => animation.finished)).then(done);
	}

	/**
	 * Reads the size of the tooltip. The first place of a point used the size of the last tooltip:
	 * with another size, this chooses the side again, from the given one.
	 */
	function measure(node: HTMLElement, from = side) {
		const [w, h] = [node.offsetWidth, node.offsetHeight];
		if (w !== width || h !== height) side = from;
		width = w;
		height = h;
	}

	// The content of a new point is in the DOM now: place it with its own size, before the browser
	// reports the size.
	const point = $derived(tip?.point);
	$effect(() => {
		if (point && element?.isConnected) measure(element, before);
	});

	/** From when the tooltip opens until it goes. */
	function mounted(node: HTMLElement) {
		element = node;
		const entered = () => node.removeAttribute('data-entering');
		animate(node, 'data-entering', entered);
		$effect(() => {
			if (open) return onPage('keydown', onEscape, true);
			const point = last;
			entered();
			animate(node, 'data-exiting', () => (closed = point));
			// The user can come back to a point before the tooltip goes.
			return () => node.removeAttribute('data-exiting');
		});
		// A tooltip that opens starts above. A change of the size must not run this function again.
		return untrack(() => {
			measure(node, 0);
			return onResize(node, () => measure(node));
		});
	}

	// The tooltip shows only in a browser. Its containing block is the figure.
	const place = $derived.by(() => {
		const plot = ctx.plotElement;
		if (!tip || !plot) {
			side = before = 0;
			placed = undefined;
			clips = undefined;
			return spot;
		}
		if (tip.point !== placed) [placed, before] = [tip.point, side];
		const figure = plot.closest('figure')!;
		// To read a style at each point is slow, thus this looks only once for the boxes that cut.
		if (!clips) {
			clips = [];
			for (
				let box: Element | null = figure;
				box && box !== document.body;
				box = box.parentElement
			) {
				if (getComputedStyle(box).overflow !== 'visible') clips.push(box);
			}
		}
		const [plotLeft, plotTop, size] = drawingOf(ctx);
		/** How many pixels of the screen a pixel in a box has: CSS can scale the page. */
		const zoomOf = (box: Element) => {
			const [shown, own] = [box.getBoundingClientRect().width, (box as HTMLElement).offsetWidth];
			// `offsetWidth` is a whole number: less than a pixel is its rounding.
			return Math.abs(shown - own) < 1 ? 1 : shown / own || 1;
		};
		const zoom = zoomOf(figure);
		// The box of a row is at one height: at the top of the plot, beside the rule. The one of
		// horizontal bars is below the bars, at the end of the plot.
		const middle = scale(keyOf(tip.point));
		const [px, py] = !row
			? [tip.x, tip.y]
			: flat
				? [Math.max(...ctx.xScale.range), middle]
				: [follow && hoveredId ? tip.x : middle, Math.min(...ctx.yScale.range)];
		const [x, y] = [plotLeft + px * size, plotTop + py * size];
		// Each box is four distances from the point, in pixels of the figure: to its top, bottom, right
		// and left.
		const from = (left: number, top: number, right: number, bottom: number) =>
			[y - top, bottom - y, right - x, x - left].map((distance) => distance / zoom);
		const inside = (box: Element, left = 0, top = 0, k = 1) =>
			from(left, top, left + box.clientWidth * k, top + box.clientHeight * k);
		const within = (box: Element) => {
			const { left, top } = box.getBoundingClientRect();
			const k = zoomOf(box);
			return inside(box, left + box.clientLeft * k, top + box.clientTop * k, k);
		};

		// The space to keep free: the sides and the bottom of the shape of the point, and what the
		// finger and the hand below it hide. The anchor of a dot or of a slice is in its middle, and the
		// tooltip starts there. A bar stays free: a horizontal one, or one that ends at its bottom.
		// A bar of zero and the point of an area have no size, and Firefox and WebKit then give the
		// corner of the plot as their place: the anchor is their place.
		const own = plot.getElementById(id!)?.getBoundingClientRect();
		const shape = own && own.width + own.height ? own : new DOMRect(x, y);
		const down = (shape.bottom - y) / zoom < 2;
		// A row keeps the band of its category free.
		const band = [((scale.bandwidth / 2) * size) / zoom, 0];
		const mark = row
			? [0, 0, 1, 1].map((i) => band[flat ? i : 1 - i])
			: from(shape.left, tip.horizontal || down ? shape.top : y, shape.right, shape.bottom);
		const hand =
			hoveredId && finger
				? from(finger.clientX - 24, finger.clientY - 24, finger.clientX + 24, finger.clientY + 48)
				: mark;
		const gap = mark.map((space, i) => Math.max(0, space, hand[i]) + offset);

		// The tooltip stays in the window, in each box that cuts it, and in the width of the figure.
		// One that is wider than the figure or that follows the pointer can go past the figure.
		const frame = within(figure);
		const boxes = [inside(plot.ownerDocument.documentElement), ...clips.map(within)];
		if (!follow && width <= figure.clientWidth) boxes.push([1e5, 1e5, frame[2], frame[3]]);
		// A box without the point in it does not cut the chart, or it hides the point too.
		const room = gap.map((_, i) =>
			Math.min(...boxes.map((box) => (Math.min(...box) < -1 ? 1e5 : box[i])))
		);

		// What stays free on each side with the tooltip there. Less than 0: it does not fit.
		const free = gap.map((space, i) => room[i] - space - (i < 2 ? height : width));
		// Above the point, or else on the nearest side with room, or else where it covers the least of
		// the point. It goes back above only with room to spare: the points under a pointer that moves
		// can be at the limit, and the tooltip must not jump at each one.
		// Above also wins by one pixel: the place of a shape has a rounding error.
		// A row has its box on the right, or else on the left, and it stays there while it fits.
		if (!side || free[side] < 0 || (!row && free[0] >= height)) {
			const cost = free.map((space, i) =>
				space < 0 ? 1e5 - space : row ? i ^ (flat ? 1 : 2) : i ? gap[i] : down ? gap[0] - 1 : 0
			);
			side = cost.indexOf(Math.min(...cost));
		}
		const far = gap[side];
		const [along, end] =
			side < 2
				? [0, side ? far + height : -far]
				: [(far + width / 2) * (side > 2 ? -1 : 1), row ? height : height / 2];
		return (spot = [
			frame[3] + Math.max(width / 2 - room[3], Math.min(along, room[2] - width / 2)),
			frame[0] + Math.max(height - room[0], Math.min(end, room[1]))
		]);
	});
</script>

<!--
	The screen reader reads the name of the focused point, thus the tooltip does not say it again.
	The tooltip never takes the focus and never contains a control.
-->
{#if shown}
	<div
		class={className}
		{@attach mounted}
		aria-hidden="true"
		data-tooltip=""
		data-series={(!row && shown.point.series) || undefined}
		style:position="absolute"
		style:left="{place[0]}px"
		style:top="{place[1]}px"
		style:margin-right="{-place[0]}px"
		style:translate="-50% -100%"
		style:pointer-events="none"
		{...restProps}
	>
		{#if children}
			{@render children(shown)}
		{:else}
			<!-- The category or the x value first. In a row, a line has the name of a series at the
			     start and its value at the end, then the notes of the marks without points. -->
			{@const lines: Line[] = row
				? shown.points.flatMap(({ point, text, active, notes }): Line[] => [
						[point.series || (flat ? ctx.xLabel : ctx.yLabel) || '', text, point.series, active],
						...notes
					])
				: shown.values}
			<div data-tooltip-key="">{shown.key}</div>
			<!-- By index: Svelte has more code for an item that the block takes apart. -->
			{#each lines as line, i (i)}
				<div
					data-tooltip-value=""
					data-series={line[2] || undefined}
					data-active={line[3] || undefined}
					style={row
						? 'display:flex;align-items:center;gap:.5em;font-variant-numeric:tabular-nums'
						: undefined}
				>
					{#if line[2]}<span data-swatch=""></span>{/if}
					{#if line[0]}<span
							data-tooltip-series=""
							style={row ? 'margin-inline-end:auto' : undefined}
						>
							{line[0]}
						</span>{/if}
					{line[1]}
				</div>
			{/each}
		{/if}
	</div>
{/if}
