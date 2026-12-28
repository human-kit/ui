<script lang="ts" generics="T, I extends string">
	import Icon from '../icon.svelte';
	/**
	 * The levels of the row groups, as a list that the user changes. A column header that the user drags
	 * here adds a level. The menu and the buttons do the same without a drag.
	 */
	import { tick, untrack } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import * as Button from '../../button/index.parts.js';
	import * as Menu from '../../menu/index.parts.js';
	import * as Sortable from '../../sortable/index.parts.js';
	import type { SortableMoveDetails } from '../../sortable/root/context.js';
	import type { GridExpansionApi } from '../core.js';
	import { apiOf } from '../link.js';

	let {
		grid,
		orientation = 'horizontal',
		class: className = '',
		...rest
	}: {
		/** `'vertical'` for a narrow place at a side of the grid. */
		orientation?: 'horizontal' | 'vertical';
		/** The handle of a grid with `grouping` or with server rows, from `gridFor`. */
		grid: { readonly expansion?: GridExpansionApi<T, I> };
	} & HTMLAttributes<HTMLDivElement> = $props();

	const id = $props.id();
	const expansion = $derived(apiOf<T>(grid)?.expansion as GridExpansionApi<T, I> | undefined);
	const words = $derived(expansion?.messages);
	const levels = $derived(expansion?.groupBy ?? []);
	const columns = $derived(expansion?.groupable ?? []);
	const free = $derived(columns.filter((c) => !levels.includes(c.id)));
	const name = (key: I) => columns.find((c) => c.id === key)?.label ?? key;
	const chips = $derived(levels.map((key) => ({ id: key, label: name(key) })));

	let element: HTMLDivElement | undefined = $state();

	function set(next: I[]) {
		expansion?.setGroupBy(next);
	}
	/** Keeps the focus in the panel when the button that had it goes away. */
	async function focus(at: number) {
		await tick();
		const buttons = element?.querySelectorAll<HTMLElement>('[data-grid-group-remove]');
		const next = buttons?.[Math.min(at, buttons.length - 1)];
		(next ?? element?.querySelector<HTMLElement>('[data-grid-group-add]'))?.focus();
	}
	function remove(key: I) {
		const at = levels.indexOf(key);
		const had = element?.contains(document.activeElement);
		set(levels.filter((level) => level !== key));
		if (had) void focus(at);
	}
	function move(details: SortableMoveDetails) {
		const next = levels.filter((level) => level !== details.itemId);
		next.splice(details.to.index, 0, details.itemId as I);
		set(next);
	}
	/** A dragged header goes before the first level whose middle is after the pointer. */
	function drop(key: I, x: number) {
		const rtl = getComputedStyle(element!).direction === 'rtl';
		let at = 0;
		const chips = element!.querySelectorAll('[data-grid-group-level]');
		for (const chip of orientation === 'vertical' ? [] : chips) {
			if (chip.getAttribute('data-grid-group-level') === key) continue;
			const box = chip.getBoundingClientRect();
			const middle = box.left + box.width / 2;
			if (rtl ? x < middle : x > middle) at++;
		}
		const next = levels.filter((level) => level !== key);
		next.splice(orientation === 'vertical' ? next.length : at, 0, key);
		set(next);
	}
	$effect(() => {
		const x = expansion,
			e = element;
		if (x && e) return untrack(() => x.dropZone(e, drop));
	});
</script>

{#if expansion && words}
	<div
		bind:this={element}
		{...rest}
		class={['hkg-gp', className]}
		role="group"
		aria-labelledby="{id}-title"
		data-grid-group-panel
		data-orientation={orientation}
		data-empty={levels.length ? undefined : ''}
	>
		<span class="hkg-gp-title" id="{id}-title">{words.groups}</span>
		<Sortable.Root controlledItems onMove={move}>
			<Sortable.List
				id="{id}-levels"
				label={words.groups}
				{orientation}
				items={chips}
				class="hkg-gp-list"
			>
				{#each chips as chip (chip.id)}
					<Sortable.Item id={chip.id} label={chip.label} class="hkg-gp-level">
						<span class="hkg-gp-chip" data-grid-group-level={chip.id}>
							<Sortable.Handle
								class="hkg-gp-handle"
								delayTouch
								onkeydown={(event: KeyboardEvent) => {
									if (event.key === 'Delete' || event.key === 'Backspace') {
										event.preventDefault();
										remove(chip.id);
									}
								}}
							>
								{chip.label}
							</Sortable.Handle>
							<Button.Root
								class="hkg-gp-remove"
								data-grid-group-remove
								aria-label={words.removeGroup(chip.label)}
								onclick={() => remove(chip.id)}
							>
								<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
									<path d="M1.5 1.5l7 7m0-7l-7 7" stroke="currentColor" stroke-width="1.5" />
								</svg>
							</Button.Root>
						</span>
					</Sortable.Item>
				{/each}
				<Sortable.DropIndicator class="hkg-gp-line" />
			</Sortable.List>
		</Sortable.Root>
		{#if !levels.length}<span class="hkg-gp-hint">{words.dropHere}</span>{/if}
		{#if free.length}
			<Menu.Root>
				<Menu.Trigger class="hkg-gp-add" data-grid-group-add>
					<Icon name="plus" />
					<span class="hkg-gp-add-name">{words.addGroup}</span>
				</Menu.Trigger>
				<Menu.Content class="hkg-gp-menu">
					{#each free as column (column.id)}
						<Menu.Item class="hkg-gp-item" onAction={() => set([...levels, column.id])}>
							{column.label}
						</Menu.Item>
					{/each}
				</Menu.Content>
			</Menu.Root>
		{/if}
	</div>
{:else if grid.expansion}
	<!-- On the server and until the mount: the same box, so nothing moves when the panel arrives. -->
	<div
		{...rest}
		class={['hkg-gp', className]}
		data-orientation={orientation}
		data-grid-group-panel
		data-pending
		aria-hidden="true"
	></div>
{/if}

<style>
	/* One row of a fixed height: its texts and its language do not change the place that it takes. */
	:global(:where(.hkg-gp)) {
		/* Its bottom line lies on the top line of a grid that touches it: one line, not two. */
		position: relative;
		z-index: 1;
		margin-bottom: -1px;
		/* A drag of a chip or to the panel must not mark its texts. */
		-webkit-user-select: none;
		user-select: none;
		display: flex;
		align-items: center;
		gap: 8px;
		height: 46px;
		overflow: auto hidden;
		scrollbar-width: thin;
		white-space: nowrap;
		box-sizing: border-box;
		padding: 6px 8px;
		border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
		border-radius: var(--hkg-radius, 8px);
		font-size: 0.875rem;
	}
	:global(:where(.hkg-gp[data-grid-dragging])) {
		border-style: dashed;
		border-color: color-mix(in srgb, currentColor 55%, transparent);
	}
	:global(:where(.hkg-gp[data-grid-drop])) {
		background: color-mix(in srgb, var(--hkg-accent, Highlight) 14%, transparent);
		border-color: var(--hkg-accent, Highlight);
	}
	/* Under a dragged header only the zone changes, not the button that the pointer passes. */
	:global(.hkg-gp[data-grid-drop] .hkg-gp-add),
	:global(.hkg-gp[data-grid-dragging] .hkg-gp-add) {
		background: transparent;
	}
	:global(:where(.hkg-gp-title)) {
		font-weight: 600;
	}
	:global(:where(.hkg-gp > *)) {
		flex: none;
	}
	:global(:where(.hkg-gp-list)) {
		display: flex;
		align-items: center;
		gap: 6px;
		position: relative;
		margin: 0;
		padding: 0;
	}
	:global(:where(.hkg-gp-list:empty)) {
		display: none;
	}
	:global(:where(.hkg-gp-level)) {
		display: flex;
		translate: var(--sortable-shift, 0 0);
	}
	:global(:where(.hkg-gp-level[data-dragging])) {
		translate: var(--sortable-drag-x, 0) var(--sortable-drag-y, 0);
		z-index: 1;
	}
	:global(:where(.hkg-gp-chip)) {
		display: inline-flex;
		align-items: center;
		border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
		border-radius: var(--hkg-radius, 999px);
		background: Canvas;
		overflow: hidden;
	}
	:global(:where(.hkg-gp-handle)) {
		display: inline-flex;
		align-items: center;
		min-height: 28px;
		padding-inline: 12px 6px;
		cursor: grab;
		border-radius: var(--hkg-radius, 999px);
	}
	:global(:where(.hkg-gp-remove, .hkg-gp-add)) {
		font: inherit;
		color: inherit;
		background: none;
		cursor: pointer;
	}
	:global(:where(.hkg-gp-remove)) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border: 0;
		border-radius: var(--hkg-radius, 999px);
	}
	:global(:where(.hkg-gp-remove:hover, .hkg-gp-add:hover)) {
		background: color-mix(in srgb, currentColor 10%, transparent);
	}
	:global(:where(.hkg-gp-add)) {
		min-height: 28px;
		padding-inline: 10px;
		border: 1px dashed color-mix(in srgb, currentColor 35%, transparent);
		border-radius: var(--hkg-radius, 999px);
	}
	:global(:where(.hkg-gp > .hkg-gp-hint)) {
		flex: 0 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		opacity: 0.7;
	}
	/* On a phone, with levels, the panel has only its levels, and the button only its sign. A screen reader still has the names. */
	@media (max-width: 520px) {
		:global(.hkg-gp:not([data-empty], [data-orientation='vertical']) > .hkg-gp-title),
		:global(.hkg-gp:not([data-empty]) .hkg-gp-add-name) {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
	/* On a phone there is no room for it, and a cut text says nothing. A screen reader still has it. */
	@media (max-width: 640px) {
		:global(.hkg-gp > .hkg-gp-hint) {
			position: absolute;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
	:global(:where(.hkg-gp-line)) {
		width: 2px;
		align-self: stretch;
		background: var(--hkg-accent, Highlight);
	}
	:global(:where(.hkg-gp-menu)) {
		min-width: 180px;
		max-height: 320px;
		overflow: auto;
		padding: 4px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.2);
	}
	:global(:where(.hkg-gp-item)) {
		display: flex;
		align-items: center;
		min-height: 32px;
		padding-inline: 10px;
		border-radius: var(--hkg-radius, 4px);
		cursor: pointer;
	}
	:global(:where(.hkg-gp-item[data-highlighted], .hkg-gp-item:focus)) {
		background: var(--hkg-accent, Highlight);
		color: var(--hkg-accent-fg, HighlightText);
		outline: none;
	}
	:global(:where(.hkg-gp[data-orientation='vertical'])) {
		flex-direction: column;
		align-items: stretch;
		height: auto;
		min-height: 46px;
		overflow: visible;
		white-space: normal;
	}
	:global(:where(.hkg-gp[data-orientation='vertical'] .hkg-gp-list)) {
		flex-direction: column;
		align-items: flex-start;
	}
	:global(:where(.hkg-gp[data-orientation='vertical'] .hkg-gp-level)) {
		translate: 0 var(--sortable-shift, 0);
	}
	:global(:where(.hkg-gp[data-orientation='vertical'] .hkg-gp-line)) {
		width: 100%;
		height: 2px;
		align-self: stretch;
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-gp:not([data-orientation='vertical']))) {
			height: calc(var(--hkg-touch, 44px) + 14px);
		}
		:global(:where(.hkg-gp-handle, .hkg-gp-add, .hkg-gp-item)) {
			min-height: var(--hkg-touch, 44px);
		}
		:global(:where(.hkg-gp-remove)) {
			width: var(--hkg-touch, 44px);
			height: var(--hkg-touch, 44px);
		}
	}
	:global(:where(.hkg-gp :focus-visible)) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: -2px;
	}
</style>
