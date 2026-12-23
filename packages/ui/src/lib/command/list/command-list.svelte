<script lang="ts" generics="T extends CommandItem = CommandItem">
	import { tick, untrack } from 'svelte';
	import { COMMAND_LABEL } from '../../internal/localized-strings.js';
	import { useCommand } from '../root/context.js';
	import type { CommandItem, CommandListProps } from '../types.js';
	import { RowHeights, type CommandRow } from './row-heights.js';

	/**
	 * Command.List — the rows that agree with the query, in their groups. The snippet draws one row.
	 */
	let {
		children,
		heading,
		class: className,
		groupClass,
		headingClass,
		virtualized,
		element = $bindable(),
		onmousedown,
		onscroll,
		...props
	}: CommandListProps<T> = $props();

	/** The rows of the first render, before there is a height to measure. */
	const FIRST_ROWS = 30;
	const AUTOMATIC_ABOVE = 100;
	const OVERSCAN = 8;

	const command = useCommand('List');
	const menu = command.state;

	let list = $state.raw<HTMLDivElement | null>(null);
	let scrollTop = $state(0);
	let viewport = $state(0);
	let measured = $state(0);
	const heights = new RowHeights();

	const isVirtual = $derived(virtualized ?? menu.count > AUTOMATIC_ABOVE);
	const rows = $derived(
		menu.sections.flatMap(({ group, items, start }): CommandRow[] => [
			...(group ? [{ key: `heading:${group}`, isHeading: true, index: start }] : []),
			...items.map((item, at) => ({ key: String(item.id), isHeading: false, index: start + at }))
		])
	);
	const offsets = $derived.by(() => {
		void measured;
		return heights.offsets(rows);
	});
	const range = $derived.by(() => {
		if (!isVirtual) return { from: 0, to: rows.length };
		if (!viewport || !measured) return { from: 0, to: FIRST_ROWS };
		const first = heights.rowAt(offsets, scrollTop);
		return {
			from: Math.max(0, first - OVERSCAN),
			to: Math.min(rows.length, heights.rowAt(offsets, scrollTop + viewport) + 1 + OVERSCAN)
		};
	});

	/** The groups that have a row in the range, with those rows only, and the space around them. */
	const view = $derived.by(() => {
		const { from, to } = range;
		const end = offsets[offsets.length - 1];
		let row = 0;
		const sections = menu.sections.flatMap((section) => {
			const start = row;
			const first = start + (section.group ? 1 : 0);
			row = first + section.items.length;
			if (row <= from || start >= to) return [];
			return {
				group: section.group,
				hasHeading: !!section.group && start >= from,
				items: section.items.slice(Math.max(0, from - first), Math.max(0, to - first))
			};
		});
		return { sections, above: offsets[from] ?? 0, below: end - (offsets[to] ?? end) };
	});

	const rowElements = () =>
		Array.from(list?.querySelectorAll<HTMLElement>('[data-command-row]') ?? []);

	// Where the first row of the viewport is on the screen. The heights of the rows above it are
	// estimates until they render: the list keeps this row in its place when they change.
	let anchor: { key: string | undefined; top: number } | null = null;
	function readAnchor() {
		const top = list?.getBoundingClientRect().top ?? 0;
		const row = rowElements().find((node) => node.getBoundingClientRect().bottom > top);
		anchor = row ? { key: row.dataset.commandRow, top: row.getBoundingClientRect().top } : null;
	}

	function handleScroll() {
		if (!isVirtual || !list) return;
		readAnchor();
		scrollTop = list.scrollTop;
	}

	$effect(() => {
		void view;
		if (!isVirtual || !list) return;
		const node = list;
		untrack(() => {
			const elements = rowElements();
			const kept = anchor && elements.find((row) => row.dataset.commandRow === anchor?.key);
			const moved = kept && anchor ? kept.getBoundingClientRect().top - anchor.top : 0;
			if (Math.abs(moved) >= 1) node.scrollTop += moved;
			anchor = null;

			const byKey = new Map(rows.map((row) => [row.key, row]));
			for (const row of elements) {
				const at = byKey.get(row.dataset.commandRow ?? '');
				if (!at || at.isHeading) continue;
				// The browser counts only the rows in the page.
				row.setAttribute('aria-setsize', String(menu.count));
				row.setAttribute('aria-posinset', String(at.index + 1));
			}
			if (!heights.measure(elements)) return;
			readAnchor();
			// Not in this effect: the rows would change before the space above them.
			queueMicrotask(() => (measured += 1));
		});
	});

	$effect(() => {
		if (!list || !isVirtual) return;
		const node = list;
		let width = node.clientWidth;
		const observer = new ResizeObserver(() => {
			// A list with no maximum height is as high as all of its rows: the screen is the limit.
			viewport = Math.min(node.clientHeight, window.innerHeight);
			if (width === node.clientWidth) return;
			width = node.clientWidth;
			heights.clear();
			if (heights.measure(rowElements())) measured += 1;
		});
		observer.observe(node);
		viewport = Math.min(node.clientHeight, window.innerHeight);
		return () => observer.disconnect();
	});

	/** Scrolls the list, and never the page, until the row is in it. */
	async function reveal(item: CommandItem) {
		const index = menu.options.indexOf(item);
		const find = () => document.getElementById(menu.optionId(item));
		if (!list || index < 0) return;
		if (index === 0) {
			list.scrollTop = 0;
			handleScroll();
			return;
		}
		if (!find() && isVirtual) {
			const row = rows.findIndex((entry) => !entry.isHeading && entry.index === index);
			list.scrollTop = offsets[row] - viewport / 2;
			anchor = null;
			scrollTop = list.scrollTop;
			await tick();
		}
		const row = find();
		if (!row || !list || menu.active !== item) return;
		// The first row of a group brings its heading.
		const previous = row.previousElementSibling;
		const start = previous?.hasAttribute('data-command-heading') ? previous : row;
		const box = list.getBoundingClientRect();
		const style = getComputedStyle(list);
		const above = start.getBoundingClientRect().top - box.top - (parseFloat(style.paddingTop) || 0);
		const below =
			row.getBoundingClientRect().bottom - box.bottom + (parseFloat(style.paddingBottom) || 0);
		if (above < 0) list.scrollTop += above;
		else if (below > 0) list.scrollTop += below;
		else return;
		// The place that the list keeps is the one after this scroll.
		handleScroll();
	}

	$effect(() => {
		const { active, keyboard } = menu;
		void menu.query;
		if (active && keyboard) untrack(() => void reveal(active));
	});

	$effect(() => {
		menu.hasList = true;
		return () => (menu.hasList = false);
	});
</script>

<div
	aria-label={props['aria-labelledby']
		? undefined
		: (menu.page?.label ?? command.text(COMMAND_LABEL))}
	tabindex="-1"
	{...props}
	bind:this={() => list, (node) => (list = element = node)}
	id={menu.listId}
	role="listbox"
	class={className}
	aria-busy={menu.isLoading || undefined}
	data-command-list="true"
	data-empty={menu.count === 0 || undefined}
	data-loading={menu.isLoading || undefined}
	data-virtualized={isVirtual || undefined}
	style:overflow-anchor={isVirtual ? 'none' : undefined}
	onscroll={(event) => {
		handleScroll();
		onscroll?.(event);
	}}
	onmousedown={(event) => {
		onmousedown?.(event);
		// The search field keeps the focus, and a phone keeps its keyboard.
		event.preventDefault();
	}}
>
	{#if isVirtual}
		<div role="presentation" style:flex="none" style:height="{view.above}px"></div>
	{/if}
	{#each view.sections as section (section.group)}
		{#if section.group}
			{@const headingId = `${menu.id}-heading-${section.group}`}
			<div
				role="group"
				class={groupClass}
				aria-label={section.hasHeading ? undefined : section.group}
				aria-labelledby={section.hasHeading ? headingId.replace(/\s/g, '-') : undefined}
				data-command-group="true"
			>
				{#if section.hasHeading}
					<div
						id={headingId.replace(/\s/g, '-')}
						role="presentation"
						class={headingClass}
						data-command-heading="true"
						data-command-row={`heading:${section.group}`}
					>
						{#if heading}{@render heading(section.group)}{:else}{section.group}{/if}
					</div>
				{/if}
				{#each section.items as item (item.id)}{@render children(item as T)}{/each}
			</div>
		{:else}
			{#each section.items as item (item.id)}{@render children(item as T)}{/each}
		{/if}
	{/each}
	{#if isVirtual}
		<div role="presentation" style:flex="none" style:height="{view.below}px"></div>
	{/if}
</div>
