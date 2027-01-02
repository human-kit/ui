<!-- The column chooser: search, show and hide, and order and pin with drag or with the keys. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import { Label } from '../../label/index.js';
	import { applySortableMove, Sortable, type SortableMoveDetails } from '../../sortable/index.js';
	import { folder } from '../data/values.js';
	import Check from '../parts/check.svelte';
	import Search from '../parts/search.svelte';
	import type { ChooserColumn, MenuKit } from './index.js';

	let { kit, version }: { kit: MenuKit; version: number } = $props();

	const words = untrack(() => kit.words());
	const fold = folder();
	const PARTS = [
		['left', words.pinLeft],
		['middle', words.middle],
		['right', words.pinRight]
	] as const;
	type Part = (typeof PARTS)[number][0];

	const all = $derived.by(() => {
		void version;
		return kit.layout();
	});
	let search = $state('');
	const needle = $derived(fold(search.trim()));
	const shows = (c: ChooserColumn) => !needle || fold(c.name).includes(needle);
	const lists = $derived(
		Object.fromEntries(PARTS.map(([part]) => [part, all.filter((c) => c.part === part)])) as Record<
			Part,
			ChooserColumn[]
		>
	);
	const shown = $derived(all.filter((c) => c.visible).length);

	function move(details: SortableMoveDetails) {
		const next = applySortableMove(lists, details, (c) => c.id);
		kit.arrange(PARTS.flatMap(([part]) => next[part].map((c) => ({ id: c.id, part }))));
	}
</script>

<Search bind:value={search} label={words.search} clear={words.clearSearch} />
<div class="hkg-row">
	<Label class="hkg-check hkg-grow">
		<Check
			checked={shown === all.length}
			mixed={shown > 0 && shown < all.length}
			onchange={() =>
				kit.show(
					all.map((c) => c.id),
					shown !== all.length
				)}
		/>
		{words.showAll}
	</Label>
	<Button.Root class="hkg-btn" onclick={() => kit.reset()}>{words.reset}</Button.Root>
</div>
<Sortable.Root controlledItems onMove={move}>
	<div class="hkg-columns">
		{#each PARTS as [part, title] (part)}
			<h3 class:hkg-sr={!lists.left.length && !lists.right.length}>{title}</h3>
			<Sortable.List id={part} label={title} items={lists[part]} class="hkg-list">
				{#each lists[part] as column (column.id)}
					<Sortable.Item
						id={column.id}
						label={column.name}
						class="hkg-column{shows(column) ? '' : ' hkg-gone'}"
					>
						<Label class="hkg-check hkg-grow">
							<Check
								checked={column.visible}
								disabled={column.visible && shown === 1}
								onchange={(on) => kit.show([column.id], on)}
							/>
							<span class="hkg-column-name">{column.name}</span>
						</Label>
						<Sortable.Handle class="hkg-handle">
							<svg
								width="16"
								height="16"
								viewBox="0 0 16 16"
								fill="currentColor"
								aria-hidden="true"
							>
								{#each [3, 8, 13] as y (y)}
									<circle cx="5.5" cy={y} r="1.1" /><circle cx="10.5" cy={y} r="1.1" />
								{/each}
							</svg>
						</Sortable.Handle>
					</Sortable.Item>
				{/each}
				<Sortable.DropIndicator class="hkg-drop" />
			</Sortable.List>
		{/each}
		{#if !all.some(shows)}
			<p class="hkg-none" role="status">{words.noColumns}</p>
		{/if}
	</div>
</Sortable.Root>

<style>
	.hkg-columns {
		min-height: 5rem;
	}
	.hkg-columns h3 {
		margin: 0.5rem 0 0.25rem;
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
		font-size: 0.75rem;
		font-weight: 500;
	}
	:global(:where(.hkg-list)) {
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 6px;
	}
	:global(:where(.hkg-column)) {
		display: flex;
		align-items: center;
		min-height: 2rem;
		background: var(--hkg-paper);
	}
	:global(:where(.hkg-column[data-dragging])) {
		opacity: 0.6;
	}
	.hkg-column-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global(:where(.hkg-handle)) {
		all: unset;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		width: 2rem;
		height: 2rem;
		color: color-mix(in srgb, var(--hkg-ink) 50%, var(--hkg-paper));
		cursor: grab;
		touch-action: none;
	}
	:global(:where(.hkg-handle:focus-visible)) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: -2px;
	}
	:global(:where(.hkg-drop)) {
		height: 2px;
		background: var(--hkg-ink);
	}
	:global(:where(.hkg-gone)) {
		display: none;
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-column)) {
			min-height: var(--hkg-touch);
		}
		:global(:where(.hkg-handle)) {
			width: var(--hkg-touch);
			height: var(--hkg-touch);
			margin-inline-end: -0.5rem;
		}
	}
</style>
