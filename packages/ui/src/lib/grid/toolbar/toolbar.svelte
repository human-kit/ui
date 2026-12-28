<script lang="ts" generics="T, M">
	import Icon from '../icon.svelte';
	import { onMount, untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { Button } from '../../button/index.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { Menu } from '../../menu/index.js';
	import { SearchField } from '../../search-field/index.js';
	import { Toolbar } from '../../toolbar/index.js';
	import { adoptPanels } from '../filter/panel-styles.js';
	import type { GridApi } from '../core.js';
	import type { HandleRef } from '../handle.svelte.js';
	import { adoptMenu } from '../menu/styles.js';
	import { en, es, type GridToolbarMessages } from './messages.js';
	import type { GridToolbarAction, GridToolbarItem } from './types.js';

	type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'role'> & {
		/** The handle of the grid, from `gridFor`. */
		grid: HandleRef<T, M, unknown>;
		/**
		 * The groups of actions and your own parts, in their order. Without it: all the groups that the
		 * modules of the handle have.
		 */
		items?: readonly GridToolbarItem<NoInfer<M>>[];
		/** Your own controls, after the groups. Use the parts of the library, such as `Button`. */
		children?: Snippet;
		class?: string;
		/** The language of the texts. Without it, the one of the `LocaleProvider`. */
		locale?: string;
		messages?: Partial<GridToolbarMessages>;
	};

	let { grid, items, children, class: className = '', locale, messages, ...rest }: Props = $props();

	let provided = $state<string | undefined>();
	getLocaleContext()?.locale.subscribe((value) => (provided = value));
	const words = $derived({
		...((locale ?? provided)?.toLowerCase().startsWith('es') ? es : en),
		...messages
	});

	// The names of the groups say which members of the handle are there.
	const handle = $derived(grid as unknown as GridApi<unknown> & { readonly mounted: boolean });
	const ready = $derived(handle.mounted);
	const MEMBER = {
		history: 'edit',
		find: 'finder',
		quickFilter: 'filtering',
		clearFilters: 'filtering',
		groups: 'expansion',
		columns: 'menus',
		calculated: 'calculated',
		export: 'exports',
		print: 'print',
		chart: 'chart'
	} as const;
	const shown = $derived(
		((items ?? Object.keys(MEMBER)) as (GridToolbarAction<M> | Snippet)[]).filter(
			(item) => typeof item !== 'string' || !!handle[MEMBER[item as keyof typeof MEMBER]]
		)
	);

	let element = $state<HTMLDivElement | null>(null);
	/** The width of the toolbar. Before it is known, all the actions are in the row. */
	let width = $state(Infinity);
	/** Grows when one of your own parts changes its size. */
	let resized = $state(0);
	let observer: ResizeObserver | undefined;
	onMount(() => {
		if (!element) return;
		adoptPanels(element);
		adoptMenu(element);
		observer = new ResizeObserver((entries) => {
			for (const entry of entries)
				if (entry.target === element) width = entry.contentRect.width;
				else resized++;
		});
		observer.observe(element);
		return () => observer?.disconnect();
	});

	/** The groups that can go to the menu. The last one goes first. */
	const MORE: readonly string[] = [
		'history',
		'clearFilters',
		'groups',
		'columns',
		'calculated',
		'export',
		'print',
		'chart'
	];
	const BUTTONS: Record<string, number> = { history: 2, groups: 2 };
	/** The width of a field that is still comfortable. It can be wider. */
	const FIELD = 140;
	let hidden = $state<readonly string[]>([]);
	/** The groups that do not fit. It reads the sizes from the row. */
	function overflow(row: HTMLElement) {
		const size = row.querySelector<HTMLElement>('.hkg-arrow')?.offsetWidth || 32;
		const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
		const group = (buttons: number) => buttons * size + (buttons - 1) * 4;
		let used = 0,
			parts = 0;
		const add = (part: number) => {
			used += part;
			parts++;
		};
		const list: string[] = [];
		for (const item of shown) {
			if (typeof item !== 'string') continue;
			if (item === 'find' || item === 'quickFilter') {
				if (item === 'quickFilter' && finding) continue;
				let field = width < 520 ? 120 : FIELD;
				if (item === 'find' && (width >= 520 || handle.finder?.text))
					field +=
						group(2) + 8 + (row.querySelector<HTMLElement>('.hkg-position')?.offsetWidth ?? 0);
				add(field);
			} else {
				list.push(item);
				add(group(BUTTONS[item] ?? 1));
			}
		}
		// Your own parts: all that is not a group of the grid.
		for (const part of row.children)
			if (!part.matches('[data-item], .hkg-more-actions')) add((part as HTMLElement).offsetWidth);
		list.sort((a, b) => MORE.indexOf(a) - MORE.indexOf(b));
		const out: string[] = [];
		const need = () => used + (out.length ? size : 0) + gap * (parts - (out.length ? 0 : 1));
		while (list.length && need() > width) {
			const item = list.pop()!;
			out.push(item);
			used -= group(BUTTONS[item] ?? 1);
			parts--;
		}
		return out;
	}
	$effect(() => {
		void [resized, ready, handle.finder?.text, handle.finder?.current, handle.finder?.count];
		if (!element || width === Infinity) return;
		for (const part of element.children)
			if (!part.matches('[data-item], .hkg-more-actions')) observer?.observe(part);
		const next = overflow(element);
		if (next.join() !== untrack(() => hidden).join()) hidden = next;
	});
	// The server and the first paint do not know the width: they have all the actions, and CSS hides
	// the ones that the menu gets. So nothing moves at the mount.
	const unmeasured = $derived(width === Infinity);
	// The first paint guesses from the sizes of the grid: a short list of actions fits in any place.
	const small = $derived(
		!children &&
			shown.reduce(
				(sum, item) =>
					typeof item !== 'string'
						? Infinity
						: sum +
							12 +
							(item === 'find' || item === 'quickFilter' ? FIELD : (BUTTONS[item] ?? 1) * 36),
				0
			) <= 300
	);
	const fit = (item: string) =>
		small || !MORE.includes(item)
			? undefined
			: MORE.indexOf(item) < MORE.indexOf('groups')
				? 'more'
				: 'less';
	const menuFrom = $derived(
		shown.some((item) => typeof item === 'string' && fit(item) === 'less')
			? 'less'
			: shown.some((item) => typeof item === 'string' && fit(item))
				? 'more'
				: undefined
	);
	// On a phone, a search for text takes the whole row: the quick filter comes back when the field is empty.
	const finding = $derived(width < 520 && !!handle.finder?.text);
	const inRow = $derived(
		shown.filter(
			(item) =>
				typeof item !== 'string' || (!hidden.includes(item) && !(finding && item === 'quickFilter'))
		)
	);
	const inMenu = $derived(
		shown.filter(
			(item): item is Extract<typeof item, string> =>
				typeof item === 'string' && hidden.includes(item)
		)
	);
	let more = $state<HTMLElement>();
	/** The actions of a group, as items of the menu. */
	function actions(item: string): [label: string, run: () => void, off?: boolean][] {
		switch (item) {
			case 'history':
				return [
					[words.undo, () => handle.edit!.undo(), !handle.edit?.canUndo],
					[words.redo, () => handle.edit!.redo(), !handle.edit?.canRedo]
				];
			case 'clearFilters':
				return [
					[
						words.clearFilters,
						() => handle.filtering!.clear(),
						!handle.filtering!.active && !handle.filtering!.quick
					]
				];
			case 'groups':
				return [
					[words.expandAll, () => handle.expansion!.expandAll()],
					[words.collapseAll, () => handle.expansion!.collapseAll()]
				];
			case 'columns':
				return [[words.columns, () => handle.menus!.openChooser(more!)]];
			case 'calculated':
				return [[words.calculated, () => handle.calculated!.open()]];
			case 'export':
				return [
					[`${words.export}: ${words.csv}`, () => void handle.exports!.csv()],
					[`${words.export}: ${words.xlsx}`, () => void handle.exports!.xlsx()],
					[`${words.export}: ${words.pdf}`, () => void handle.exports!.pdf()]
				];
			case 'print':
				return [[words.print, () => handle.print!()]];
			default:
				return [[words.chart, () => handle.chart!.open()]];
		}
	}
	const ICONS = {
		undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
		redo: 'm15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
		previous: 'm18 15-6-6-6 6',
		next: 'm6 9 6 6 6-6',
		clear: 'M13 3H4l6 8v7l4 2v-5M16 4l5 5M21 4l-5 5',
		expand: 'm7 15 5 5 5-5M7 9l5-5 5 5',
		collapse: 'm7 20 5-5 5 5M7 4l5 5 5-5',
		columns: 'M4 4h16v16H4zM9.5 4v16M14.5 4v16',
		calculated: 'M5 12h14M12 5v14',
		export: 'M12 3v12m-5-5 5 5 5-5M5 21h14',
		print: 'M7 9V3h10v6M7 17H4v-8h16v8h-3M7 14h10v7H7z',
		chart: 'M4 4v16h16M9 16v-5M13 16V8M17 16v-3',
		more: 'M5 12h.01M12 12h.01M19 12h.01'
	};

	const findKey = (event: KeyboardEvent) => {
		if (event.key !== 'Enter' || !event.shiftKey) return;
		event.preventDefault();
		handle.finder?.previous();
	};
</script>

{#snippet drawing(path: string, weight = 1.8)}
	<svg
		width="16"
		height="16"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width={weight}
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"><path d={path} /></svg
	>
{/snippet}

<!-- A button with a drawing: its name is its label, and the tooltip. -->
{#snippet button(
	label: string,
	icon: string,
	run: (anchor: HTMLElement) => void,
	off = false,
	wide = false
)}
	<Button.Root
		class="hkg-btn hkg-arrow"
		aria-label={label}
		title={label}
		disabled={off || !ready}
		data-wide={wide ? '' : undefined}
		focusableWhenDisabled
		onclick={(event: MouseEvent) => run(event.currentTarget as HTMLElement)}
	>
		{@render drawing(icon)}
	</Button.Root>
{/snippet}

<Toolbar.Root
	bind:element
	class={`hkg-toolbar ${className}`.trim()}
	aria-label={rest['aria-labelledby'] ? undefined : words.toolbar}
	data-unmeasured={unmeasured ? '' : undefined}
	{...rest}
>
	{#each inRow as item (item)}
		{#if typeof item !== 'string'}
			{@render item()}
		{:else if item === 'history'}
			<Toolbar.Group data-item={item} aria-label={words.history} data-fit={fit(item)}>
				{@render button(words.undo, ICONS.undo, () => handle.edit!.undo(), !handle.edit?.canUndo)}
				{@render button(words.redo, ICONS.redo, () => handle.edit!.redo(), !handle.edit?.canRedo)}
			</Toolbar.Group>
		{:else if item === 'find'}
			<Toolbar.Group data-item={item} aria-label={words.find}>
				<SearchField.Root
					class="hkg-find"
					value={handle.finder!.text}
					disabled={!ready}
					onChange={(text) => handle.finder!.search(text)}
					onSubmit={() => handle.finder!.next()}
				>
					<SearchField.Input
						class="hkg-in"
						aria-label={words.find}
						placeholder={words.find}
						onkeydown={findKey}
					/>
					<SearchField.Clear class="hkg-search-clear" aria-label={words.clearSearch}>
						<Icon name="close" />
					</SearchField.Clear>
				</SearchField.Root>
				<!-- A narrow row has the arrows only while there is a text to find. -->
				{#if width >= 520 || handle.finder!.text}
					{@render button(
						words.previous,
						ICONS.previous,
						() => handle.finder!.previous(),
						!handle.finder!.count,
						!handle.finder!.text
					)}
					{@render button(
						words.next,
						ICONS.next,
						() => handle.finder!.next(),
						!handle.finder!.count,
						!handle.finder!.text
					)}
				{/if}
				<!-- The grid says the matches to a screen reader. -->
				<span class="hkg-position" aria-hidden="true" dir="auto">
					{handle.finder!.text ? words.position(handle.finder!.current, handle.finder!.count) : ''}
				</span>
			</Toolbar.Group>
		{:else if item === 'quickFilter'}
			<Toolbar.Group data-item={item} aria-label={words.quickFilter}>
				<SearchField.Root
					class="hkg-find"
					value={handle.filtering!.quick}
					disabled={!ready}
					onChange={(text) => handle.filtering!.search(text)}
				>
					<SearchField.Input
						class="hkg-in"
						aria-label={words.quickFilter}
						placeholder={words.quickFilter}
					/>
					<SearchField.Clear class="hkg-search-clear" aria-label={words.clearSearch}>
						<Icon name="close" />
					</SearchField.Clear>
				</SearchField.Root>
			</Toolbar.Group>
		{:else if item === 'clearFilters'}
			<Toolbar.Group data-item={item} data-fit={fit(item)}>
				{@render button(
					words.clearFilters,
					ICONS.clear,
					() => handle.filtering!.clear(),
					!handle.filtering!.active && !handle.filtering!.quick
				)}
			</Toolbar.Group>
		{:else if item === 'groups'}
			<Toolbar.Group data-item={item} aria-label={words.groups} data-fit={fit(item)}>
				{@render button(words.expandAll, ICONS.expand, () => handle.expansion!.expandAll())}
				{@render button(words.collapseAll, ICONS.collapse, () => handle.expansion!.collapseAll())}
			</Toolbar.Group>
		{:else if item === 'columns'}
			<Toolbar.Group data-item={item} data-fit={fit(item)}>
				{@render button(words.columns, ICONS.columns, (anchor) =>
					handle.menus!.openChooser(anchor)
				)}
			</Toolbar.Group>
		{:else if item === 'calculated'}
			<Toolbar.Group data-item={item} data-fit={fit(item)}>
				{@render button(words.calculated, ICONS.calculated, () => handle.calculated!.open())}
			</Toolbar.Group>
		{:else if item === 'export'}
			<Toolbar.Group data-item={item} data-fit={fit(item)}>
				<Menu.Root>
					<Menu.Trigger
						class="hkg-btn hkg-arrow"
						aria-label={words.export}
						title={words.export}
						disabled={!ready}
					>
						{@render drawing(ICONS.export)}
					</Menu.Trigger>
					<Menu.Content class="hkg-menu" aria-label={words.export}>
						<Menu.Item class="hkg-item" onAction={() => void handle.exports!.csv()}>
							{words.csv}
						</Menu.Item>
						<Menu.Item class="hkg-item" onAction={() => void handle.exports!.xlsx()}>
							{words.xlsx}
						</Menu.Item>
						<Menu.Item class="hkg-item" onAction={() => void handle.exports!.pdf()}>
							{words.pdf}
						</Menu.Item>
					</Menu.Content>
				</Menu.Root>
			</Toolbar.Group>
		{:else if item === 'print'}
			<Toolbar.Group data-item={item} data-fit={fit(item)}>
				{@render button(words.print, ICONS.print, () => handle.print!())}
			</Toolbar.Group>
		{:else if item === 'chart'}
			<Toolbar.Group data-item={item} data-fit={fit(item)}>
				{@render button(words.chart, ICONS.chart, () => handle.chart!.open())}
			</Toolbar.Group>
		{/if}
	{/each}
	{@render children?.()}
	{#if inMenu.length || (unmeasured && menuFrom)}
		<div class="hkg-more-actions" data-from={unmeasured ? menuFrom : undefined} bind:this={more}>
			<Menu.Root>
				<Menu.Trigger
					class="hkg-btn hkg-arrow"
					aria-label={words.more}
					title={words.more}
					disabled={!ready}
				>
					<!-- Heavier: its three points must not look like a disabled button. -->
					{@render drawing(ICONS.more, 3)}
				</Menu.Trigger>
				<Menu.Content class="hkg-menu" aria-label={words.more}>
					{#each inMenu as item (item)}
						{#each actions(item) as [label, run, off] (label)}
							<Menu.Item class="hkg-item" disabled={off} onAction={run}>{label}</Menu.Item>
						{/each}
					{/each}
				</Menu.Content>
			</Menu.Root>
		</div>
	{/if}
</Toolbar.Root>

<style>
	/* A style of the component, not of the mount: the server paint has the same row. */
	:global(:where(.hkg-toolbar)) {
		/* Always one row. What does not fit goes to the menu at the end, so the grid never moves down. */
		display: flex;
		flex-wrap: nowrap;
		gap: 12px;
		align-items: center;
		min-width: 0;
		padding-block: 6px;
		overflow-x: auto;
		scrollbar-width: thin;
		font-size: 14px;
		line-height: 1.4;
		color: inherit;
	}
	:global(:where(.hkg-toolbar > *)) {
		flex: none;
	}
	:global(:where(.hkg-toolbar [role='group'])) {
		display: flex;
		gap: 4px;
		align-items: center;
	}
	:global(:where(.hkg-toolbar [role='group']:has(> .hkg-find))) {
		flex: 0 1 auto;
		min-width: 0;
	}
	/* The size of the fields and of the buttons, as in the panels of the grid. */
	:global(:where(.hkg-toolbar .hkg-in, .hkg-toolbar .hkg-btn)) {
		box-sizing: border-box;
		min-height: 32px;
		margin: 0;
		padding: 4px 8px;
		font: inherit;
		color: inherit;
		background: Canvas;
		border: 1px solid color-mix(in srgb, CanvasText 28%, transparent);
		border-radius: var(--hkg-radius, 6px);
	}
	:global(:where(.hkg-toolbar .hkg-btn[aria-disabled='true'])) {
		opacity: 0.45;
		cursor: default;
	}
	:global(:where(.hkg-toolbar .hkg-find)) {
		position: relative;
		display: flex;
		width: 180px;
		min-width: 80px;
		flex: 0 1 auto;
	}
	:global(:where(.hkg-toolbar .hkg-find > input)) {
		width: 100%;
		padding-inline-end: 28px;
	}
	:global(:where(.hkg-toolbar .hkg-search-clear)) {
		position: absolute;
		inset-inline-end: 2px;
		top: 50%;
		translate: 0 -50%;
		width: 26px;
		height: 26px;
		padding: 0;
		border: 0;
	}
	:global(:where(.hkg-toolbar [data-empty]) > :where(.hkg-search-clear)) {
		display: none;
	}
	:global(:where(.hkg-toolbar .hkg-position)) {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		opacity: 0.75;
	}
	:global(:where(.hkg-toolbar .hkg-position:not(:empty))) {
		padding-inline: 4px;
	}
	:global(:where(.hkg-toolbar .hkg-arrow)) {
		flex: none;
		display: inline-grid;
		place-items: center;
		min-width: 32px;
	}
	/* Above the padding of a button of the panels, which the mount adds after this style. */
	:global(.hkg-toolbar :where(.hkg-arrow)) {
		padding: 0;
	}
	:global(:where(.hkg-toolbar .hkg-more-actions)) {
		margin-inline-start: auto;
	}
	/* Until the mount measures the row, CSS takes out what the menu gets. */
	:global(:where(.hkg-toolbar[data-unmeasured])) {
		container-type: inline-size;
		box-sizing: border-box;
		width: 100%;
	}
	:global(:where(.hkg-toolbar[data-unmeasured] .hkg-more-actions)) {
		display: none;
	}
	@container (width < 800px) {
		:global(.hkg-toolbar[data-unmeasured] [data-fit='less']) {
			display: none;
		}
		:global(.hkg-toolbar[data-unmeasured] .hkg-more-actions[data-from='less']) {
			display: block;
		}
	}
	@container (width < 520px) {
		:global(.hkg-toolbar[data-unmeasured] [data-fit]),
		:global(.hkg-toolbar[data-unmeasured] [data-wide]) {
			display: none;
		}
		:global(.hkg-toolbar[data-unmeasured] .hkg-more-actions[data-from]) {
			display: block;
		}
	}
	/* On a phone, the two fields share the free width. */
	@media (max-width: 640px) {
		:global(:where(.hkg-toolbar)) {
			gap: 8px;
		}
		:global(:where(.hkg-toolbar > [role='group']:has(> .hkg-find))) {
			flex: 1 1 0;
		}
		:global(:where(.hkg-toolbar .hkg-find)) {
			flex: 1 1 auto;
			width: auto;
			min-width: 40px;
		}
		:global(:where(.hkg-toolbar .hkg-position)) {
			font-size: 12px;
		}
		:global(:where(.hkg-toolbar .hkg-position:not(:empty))) {
			padding-inline: 0;
		}
		:global(:where(.hkg-toolbar > [role='group']:has(input))) {
			flex: 1 1 0;
			min-width: 0;
		}
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-toolbar .hkg-in, .hkg-toolbar .hkg-btn)) {
			min-height: var(--hkg-touch, 44px);
		}
		:global(:where(.hkg-toolbar .hkg-arrow)) {
			min-width: var(--hkg-touch, 44px);
		}
	}
</style>
