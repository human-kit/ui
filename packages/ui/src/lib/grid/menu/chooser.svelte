<!-- The column chooser: search, show and hide, and order and pin with drag or with the keys. -->
<script lang="ts">
	import Icon from '../icon.svelte';
	import { untrack } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import { Checkbox } from '../../checkbox/index.js';
	import { Label } from '../../label/index.js';
	import * as SearchField from '../../search-field/index.parts.js';
	import { applySortableMove, Sortable, type SortableMoveDetails } from '../../sortable/index.js';
	import { folder } from '../data/values.js';
	import type { ChooserColumn, MenuKit } from './index.js';

	let {
		kit,
		version,
		embedded = false
	}: {
		kit: MenuKit;
		version: number;
		/** `true` in a panel that stays open: no title and no "Close". */
		embedded?: boolean;
	} = $props();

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
	const everything = $derived(shown === all.length ? 'true' : shown ? 'mixed' : 'false');

	function move(details: SortableMoveDetails) {
		const next = applySortableMove(lists, details, (c) => c.id);
		kit.arrange(PARTS.flatMap(([part]) => next[part].map((c) => ({ id: c.id, part }))));
	}
</script>

{#if !embedded}<h2>{words.columns.replace('…', '')}</h2>{/if}
<SearchField.Root bind:value={search} class="hkg-search">
	<SearchField.Input class="hkg-in" aria-label={words.search} placeholder={words.search} />
	<SearchField.Clear class="hkg-search-clear" aria-label={words.clearSearch}>
		<Icon name="close" />
	</SearchField.Clear>
</SearchField.Root>
<div class="hkg-row">
	<Label class="hkg-grow hkg-check">
		<Checkbox.Root
			class="hkg-cbx"
			checked={everything === 'true'}
			indeterminate={everything === 'mixed'}
			controlledChecked
			controlledIndeterminate
			onCheckedChange={() =>
				kit.show(
					all.map((c) => c.id),
					everything !== 'true'
				)}
		>
			<span class="hkg-box" data-state={everything} aria-hidden="true"></span>
		</Checkbox.Root>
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
						<Sortable.Handle class="hkg-handle">⋮⋮</Sortable.Handle>
						<Label class="hkg-grow">
							<Checkbox.Root
								class="hkg-cbx"
								checked={column.visible}
								controlledChecked
								disabled={column.visible && shown === 1}
								onCheckedChange={(on) => kit.show([column.id], on)}
							>
								<span class="hkg-box" data-state={column.visible} aria-hidden="true"></span>
							</Checkbox.Root>
							<span class="hkg-name">{column.name}</span>
						</Label>
					</Sortable.Item>
				{/each}
				<Sortable.DropIndicator class="hkg-drop" />
			</Sortable.List>
		{/each}
		{#if !all.some(shows)}
			<p role="status">{words.noColumns}</p>
		{/if}
	</div>
</Sortable.Root>
{#if !embedded}
	<div class="hkg-row hkg-end">
		<Button.Root class="hkg-btn" data-primary onclick={() => kit.close()}>{words.close}</Button.Root
		>
	</div>
{/if}
