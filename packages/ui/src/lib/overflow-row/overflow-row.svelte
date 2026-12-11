<script module lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { ClassValue } from '../utils/cn.js';

	export type OverflowRowState = {
		/** Number of items that don't fit and are hidden. */
		count: number;
		/** Number of items actually rendered (0 when not even one fits). */
		visible: number;
		/** Total number of items. */
		total: number;
	};

	export type OverflowRowProps<T> = {
		/** The full list to render on a single line. */
		items: T[];
		/** Stable key for each item (used for keyed `{#each}` and re-measure). */
		getKey: (item: T, index: number) => string | number;
		/**
		 * Renders a single item. Receives the item and its index.
		 *
		 * In overflow mode the snippet renders twice (visible row + hidden measurement
		 * mirror), so it must be render-pure: any effects it owns run twice, and `id`
		 * attributes inside the mirror copy are stripped to avoid duplicate ids.
		 */
		children: Snippet<[{ item: T; index: number }]>;
		/**
		 * Optional overflow indicator. When provided, the row is constrained to a
		 * single line: items that don't fit are not rendered, and this snippet renders
		 * at the end with how many are hidden (plus `visible`/`total`, so the consumer
		 * can e.g. show a summary when nothing fits). Without `overflow`, every item
		 * renders and wrapping is left to the consumer's styles.
		 *
		 * Before the first measure, the component also makes a hidden copy of this snippet for
		 * each possible count. An inline script shows the correct copy before the first paint.
		 * Thus the snippet must be render-pure, as `children` must be.
		 */
		overflow?: Snippet<[OverflowRowState]>;
		/**
		 * Horizontal space (px) to keep free inside the measured parent for siblings
		 * such as a search input, so the overflow calc doesn't claim the whole row.
		 * Only used in overflow mode.
		 */
		reserve?: number;
		class?: ClassValue;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'children'>;
</script>

<script lang="ts" generics="T">
	import { prePaintScript, releasePrePaint } from './pre-paint.js';

	let {
		items,
		getKey,
		children,
		overflow,
		reserve = 0,
		class: className = '',
		style,
		...rest
	}: OverflowRowProps<T> = $props();

	const overflowEnabled = $derived(!!overflow);

	// --- single-line overflow measurement -------------------------------------
	// The visible row hugs its content, so a sibling (e.g. a search input) sits
	// right after the last item with no dead gap. The available width therefore
	// can't come from the row itself — it comes from the parent, minus `reserve`.
	// A hidden mirror measures every item at its natural width; deriving from the
	// mirror (never the visible row) keeps the calc stable and free of feedback.
	let containerEl = $state<HTMLElement>();
	let mirrorEl = $state<HTMLElement>();
	let availableWidth = $state(0);
	// Keyed, not by index: after `items` change, a width belongs to the item it was measured on.
	let itemWidths = $state<Map<string | number, number>>(new Map());
	let indicatorWidth = $state(0);
	let gap = $state(0);
	// Stays true after the first measure. When `items` change, the mirror measures again one
	// effect later: until then the row keeps its layout (and its chip node) instead of drawing
	// every item for one pass.
	let mirrorMeasured = $state(false);

	$effect(() => {
		const parent = containerEl?.parentElement;
		if (!overflowEnabled || !parent) return;
		const measure = () => {
			const styles = getComputedStyle(parent);
			const paddingX =
				(parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
			const parentGap = parseFloat(styles.columnGap || styles.gap || '0') || 0;
			// The parent gap sits between the row and the reserved sibling, so it
			// only eats space when something is actually reserved; subtracting it
			// unconditionally would hide an item that fits.
			availableWidth = parent.clientWidth - paddingX - (reserve > 0 ? parentGap + reserve : 0);
		};
		const observer = new ResizeObserver(measure);
		observer.observe(parent);
		measure();
		return () => observer.disconnect();
	});

	$effect(() => {
		const mirror = mirrorEl;
		if (!overflowEnabled || !mirror) {
			// No row on screen (no items): the next row starts from a first measure again.
			mirrorMeasured = false;
			return;
		}
		// Re-measure whenever the items change.
		void items;
		const measure = () => {
			// The mirror duplicates the consumer snippet: strip any `id` so label/aria
			// associations keep resolving to the visible copy (ids don't affect layout).
			for (const node of mirror.querySelectorAll('[id]')) node.removeAttribute('id');
			const nodes = Array.from(mirror.children) as HTMLElement[];
			// Every child but the last is an item; the last is the indicator sample.
			const itemNodes = nodes.slice(0, items.length);
			itemWidths = new Map(
				itemNodes.map((node, index) => [
					getKey(items[index], index),
					node.getBoundingClientRect().width
				])
			);
			const indicator = nodes[nodes.length - 1];
			indicatorWidth = items.length > 0 && indicator ? indicator.getBoundingClientRect().width : 0;
			const styles = getComputedStyle(mirror);
			gap = parseFloat(styles.columnGap || styles.gap || '0') || 0;
			mirrorMeasured = true;
		};
		// Items can resize after mount (webfonts, async content): the mirror hugs its
		// content, so observing it re-measures whenever any item changes size.
		const observer = new ResizeObserver(measure);
		observer.observe(mirror);
		measure();
		return () => observer.disconnect();
	});

	const measured = $derived(availableWidth > 0 && mirrorMeasured);

	// The server's markup holds a chip for each possible count, for the inline script to pick
	// one before the first paint. The first measure here replaces them with the real chip.
	let settled = $state(false);
	$effect(() => {
		if (measured) settled = true;
	});

	// Runs after the measuring effects above: the update they cause and this hand-back land in
	// the same frame, so the row never shows a state between the script's and this one.
	$effect(() => {
		if (containerEl) releasePrePaint(containerEl);
	});

	const visibleCount = $derived.by(() => {
		if (!overflowEnabled) return items.length;
		// Until measured, render everything (so the mirror can size the items).
		if (!measured) return items.length;
		// Between a change of `items` and the next measure, an item without a width yet counts
		// as one that does not fit.
		const widths = items.map((item, index) => itemWidths.get(getKey(item, index)) ?? Infinity);
		const totalWidth =
			widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(widths.length - 1, 0);
		if (totalWidth <= availableWidth) return items.length;
		// Doesn't all fit: reserve room for the overflow indicator.
		const usableWidth = availableWidth - indicatorWidth - gap;
		let used = 0;
		let count = 0;
		for (const width of widths) {
			const next = used + width + (count > 0 ? gap : 0);
			if (next > usableWidth) break;
			used = next;
			count++;
		}
		return count;
	});

	const visibleItems = $derived(overflowEnabled ? items.slice(0, visibleCount) : items);
	const hiddenCount = $derived(items.length - visibleItems.length);

	// The consumer's inline `style` must also apply to the mirror: gaps, fonts or
	// paddings set inline change the measured widths just like classes do.
	const mirrorStyle = $derived(
		`${style ? `${style}; ` : ''}width: max-content; max-width: none; flex-wrap: nowrap;`
	);
</script>

{#if items.length > 0}
	<div
		bind:this={containerEl}
		class={className}
		{style}
		style:flex-wrap={overflowEnabled ? 'nowrap' : null}
		style:overflow-x={overflowEnabled ? 'clip' : null}
		data-measured={overflowEnabled && measured ? '' : undefined}
		{...rest}
	>
		{#each visibleItems as item, index (getKey(item, index))}
			{@render children({ item, index })}
		{/each}

		{#if overflowEnabled && hiddenCount > 0}
			{@render overflow?.({
				count: hiddenCount,
				visible: visibleItems.length,
				total: items.length
			})}
		{/if}

		{#if overflowEnabled && !settled}
			<!-- Hidden until the inline script shows the one that matches its measure. -->
			{#each { length: items.length }, index}
				<span data-overflow-preview style="display: none">
					{@render overflow?.({
						count: index + 1,
						visible: items.length - index - 1,
						total: items.length
					})}
				</span>
			{/each}
		{/if}
	</div>

	{#if overflowEnabled}
		<!--
			Measurement mirror: renders every item (and an indicator sample) at natural
			width, off the layout/a11y/tab flow, purely to size the visible row above.
			The zero-size overflow:hidden wrapper keeps the max-content mirror from
			growing the page's scrollable area.
		-->
		<div
			style="position: absolute; top: 0; left: 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none;"
			aria-hidden="true"
			inert
		>
			<div bind:this={mirrorEl} class={className} style={mirrorStyle}>
				{#each items as item, index (getKey(item, index))}
					{@render children({ item, index })}
				{/each}
				{@render overflow?.({ count: items.length, visible: items.length, total: items.length })}
			</div>
		</div>
		<!-- The server cannot measure: this lays the row out while the page parses, before the
			first paint. It sets styles only, so hydration still finds the server's markup. -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- a fixed source and a number, no user text. -->
		{@html prePaintScript(reserve)}
	{/if}
{/if}
