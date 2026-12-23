<script lang="ts">
	import { onResize } from '../internal/resize.js';
	import { useChartContext } from '../root/context.js';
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
	// The last event of a finger, or `null` for a pointer that hides nothing.
	let finger: PointerEvent | null = $state.raw(null);
	// Escape closes the tooltip until the user moves to another point.
	let dismissed = $state(false);

	// The tooltip shows the point under the pointer, or the point that has the keyboard focus.
	const id = $derived(dismissed ? null : (hoveredId ?? (ctx.focus.visible ? ctx.focus.id : null)));

	const tip = $derived.by(() => {
		const found = ctx.locate(id);
		if (!found) return null;
		const { mark, series, points, horizontal } = found.entry;
		const point = points[found.index];
		const [left, y] = ctx.anchor(mark, series, found.index)!;
		// A tooltip that follows the pointer goes along with it, at the height of the point under it.
		// The point that has the keyboard focus has no pointer, thus its tooltip stays at the point.
		const x = follow && hoveredId ? pointerX : left;
		return {
			point,
			x,
			y,
			xText: ctx.formatX(ctx.toX(point.x)),
			yText: ctx.formatY(ctx.toY(point.y)),
			horizontal
		};
	});

	// A tooltip that closes shows its last point until its animations end. The `out:` directive of
	// Svelte does this too, but it adds about 1 kB of the transition engine to each application.
	let last: typeof tip = null;
	let closed: typeof tip = $state.raw(null);
	const shown = $derived(tip ? (last = tip) : last === closed ? null : last);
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
		if (ctx.plotElement!.closest('[inert]')) return;
		event.preventDefault();
		closedAt = hoveredId;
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
		const on = <E extends Event>(type: string, handler: (event: E) => void, target: Node = plot) =>
			target.addEventListener(type, handler as (event: Event) => void, controller);
		const onPointer = (event: PointerEvent) => {
			const next = ctx.nearest(event.clientX, event.clientY);
			if (closedAt !== null && next === closedAt) return;
			closedAt = null;
			if (next !== hoveredId) dismissed = false;
			hoveredId = next;
			pointerX = event.clientX - plot.getBoundingClientRect().left;
			finger = event.pointerType === 'touch' ? event : null;
		};
		// Each tap enters too, thus a second tap at a point opens its box again.
		on('pointerenter', () => (closedAt = null));
		on('pointermove', onPointer);
		on('pointerdown', onPointer);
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

	// Two numbers, not an array: a tooltip that opens again with the same size then changes nothing.
	let width = $state(0);
	let height = $state(0);
	// The figure and the boxes around it that can cut the tooltip, while it is open.
	let clips: Element[] | undefined;
	// The side of the point that the tooltip is on: 0 above, 1 below, 2 right and 3 left.
	let side = 0;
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

	/** From when the tooltip opens until it goes. */
	function mounted(node: HTMLElement) {
		const entered = () => node.removeAttribute('data-entering');
		animate(node, 'data-entering', entered);
		$effect(() => {
			if (open) {
				document.addEventListener('keydown', onEscape, true);
				return () => document.removeEventListener('keydown', onEscape, true);
			}
			const point = last;
			entered();
			animate(node, 'data-exiting', () => (closed = point));
			// The user can come back to a point before the tooltip goes.
			return () => node.removeAttribute('data-exiting');
		});
		let measured = false;
		return onResize(node, () => {
			const [w, h] = [node.offsetWidth, node.offsetHeight];
			// The first place used the size of the last tooltip: with another size, choose the side again.
			if (!measured && (w !== width || h !== height)) side = 0;
			measured = true;
			width = w;
			height = h;
		});
	}

	// The tooltip shows only in a browser. Its containing block is the figure.
	const place = $derived.by(() => {
		const plot = ctx.plotElement;
		if (!tip || !plot) {
			side = 0;
			clips = undefined;
			return spot;
		}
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
		// Each box is four distances from the point: to its top, bottom, right and left.
		const origin = plot.getBoundingClientRect();
		const [x, y] = [origin.left + tip.x, origin.top + tip.y];
		const from = (left: number, top: number, right: number, bottom: number) => [
			y - top,
			bottom - y,
			right - x,
			x - left
		];
		const inside = (box: Element, left = 0, top = 0) =>
			from(left, top, left + box.clientWidth, top + box.clientHeight);
		const within = (box: Element) => {
			const { left, top } = box.getBoundingClientRect();
			return inside(box, left + box.clientLeft, top + box.clientTop);
		};

		// The space to keep free: the sides and the bottom of the shape of the point, and what the
		// finger and the hand below it hide. The anchor of a dot or of a slice is in its middle, and the
		// tooltip starts there. A bar stays free: a horizontal one, or one that ends at its bottom.
		// A bar of zero and the point of an area have no size, and Firefox and WebKit then give the
		// corner of the plot as their place: the anchor is their place.
		const own = document.getElementById(id!)?.getBoundingClientRect();
		const shape = own && own.width + own.height ? own : new DOMRect(x, y);
		const down = shape.bottom - y < 2;
		const mark = from(
			shape.left,
			tip.horizontal || down ? shape.top : y,
			shape.right,
			shape.bottom
		);
		const hand =
			hoveredId && finger
				? from(finger.clientX - 24, finger.clientY - 24, finger.clientX + 24, finger.clientY + 48)
				: mark;
		const gap = mark.map((space, i) => Math.max(0, space, hand[i]) + offset);

		// The tooltip stays in the window, in each box that cuts it, and in the width of the figure.
		// One that is wider than the figure or that follows the pointer can go past the figure.
		const frame = within(figure);
		const boxes = [inside(document.documentElement), ...clips.map(within)];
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
		if (!side || free[side] < 0 || free[0] >= height) {
			const cost = free.map((space, i) =>
				space < 0 ? 1e5 - space : i ? gap[i] : down ? gap[0] - 1 : 0
			);
			side = cost.indexOf(Math.min(...cost));
		}
		const far = gap[side];
		const [along, end] =
			side < 2
				? [0, side ? far + height : -far]
				: [(far + width / 2) * (side > 2 ? -1 : 1), height / 2];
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
		data-series={shown.point.series || undefined}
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
			{@const texts = [
				[ctx.xLabel, shown.xText],
				[ctx.yLabel, shown.yText]
			].map((part) => part.join(' ').trim())}
			<!-- The category or the x value first, then the series and the value. -->
			<div data-tooltip-key="">{texts[+shown.horizontal]}</div>
			<div data-tooltip-value="">
				{#if shown.point.series}<span data-tooltip-series="">{shown.point.series}</span>{/if}
				{texts[+!shown.horizontal]}
			</div>
		{/if}
	</div>
{/if}
