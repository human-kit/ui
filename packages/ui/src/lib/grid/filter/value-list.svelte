<!--
	The list of the values of a column, with search, counts and "Select all". A flat list is a `ListBox` of the
	library, which mounts only the rows in view. Dates show as years, months and days.
-->
<script lang="ts">
	import Icon from '../icon.svelte';
	import { untrack } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import * as Checkbox from '../../checkbox/index.parts.js';
	import { ListBox } from '../../listbox/index.js';
	import * as SearchField from '../../search-field/index.parts.js';
	import { folder } from '../data/values.js';
	import DateTree from './date-tree.svelte';
	import type { FilterKit, FilterValue, ValueList } from './index.js';
	import type { FilterNode } from './model.js';

	let {
		kit,
		id,
		part,
		onpart,
		compact = false
	}: {
		kit: FilterKit;
		id: string;
		part: FilterNode | undefined;
		onpart: (part: FilterNode | undefined) => void;
		/** In the builder: the box is as tall as what a search finds, so it has no empty part. */
		compact?: boolean;
	} = $props();

	// The panel is new for each grid, so `kit` does not change.
	const col = untrack(() => kit.column(id));
	// svelte-ignore state_referenced_locally
	const words = kit.words();
	// svelte-ignore state_referenced_locally
	const format = new Intl.NumberFormat(kit.locale());
	const fold = folder();
	const dates = col.type === 'date';
	const given = col.definition.filter;
	const rule = typeof given === 'object' ? given : undefined;
	const nested = dates || !!rule?.path;

	type Value = FilterValue & { key: number };
	let all = $state.raw<Value[]>([]);
	let ready = $state(false);
	/** The values that the filter leaves out. `version` tells the page that it changed. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- `version` tells the page
	const off = new Set<FilterValue>();
	let version = $state(0);
	/** `true` for a filter that has the values that stay: a new value of the data then does not pass. */
	let listed = untrack(() => part?.op === 'in');

	function start(data: ValueList) {
		const blank = { values: [null], label: words.blanks, count: data.blanks };
		const list = (data.blanks ? [blank, ...data.list] : data.list) as Value[];
		for (let i = 0; i < list.length; i++) list[i].key = i;
		const p = untrack(() => part);
		if (p && (p.op === 'in' || p.op === 'notIn')) {
			const listed = new Set(p.value as unknown[]);
			for (const v of list) if (v.values.some((x) => listed.has(x)) !== (p.op === 'in')) off.add(v);
		}
		all = list;
		ready = true;
	}
	const data = untrack(() => kit.values(id));
	if (data instanceof Promise) void data.then(start);
	else start(data);

	let search = $state('');
	const needle = $derived(fold(search.trim()));
	const found = $derived(needle ? all.filter((v) => fold(v.label).includes(needle)) : all);
	const checked = $derived.by(() => {
		void version;
		const keys: number[] = [];
		for (const v of found) if (!off.has(v)) keys.push(v.key);
		return keys;
	});
	const everything = $derived(
		checked.length === found.length ? 'true' : checked.length ? 'mixed' : 'false'
	);

	/** The shortest model for the choice: the values that stay, or the ones that go. */
	function send() {
		version++;
		if (!off.size) {
			listed = false;
			return onpart(undefined);
		}
		const keep = rule?.newValues ? rule.newValues === 'hide' : listed;
		const value: unknown[] = [];
		for (const v of all) if (off.has(v) !== keep) value.push(...v.values);
		onpart({ field: col.field, op: keep ? 'in' : 'notIn', value });
	}
	function set(values: readonly FilterValue[], on: boolean) {
		// With nothing checked, what the user checks next is the list of what stays.
		if (!on && values.length === all.length) listed = true;
		for (const v of values)
			if (on) off.delete(v);
			else off.add(v);
		send();
	}
	/** The list gives its new selection. The values that the search hides keep their state. */
	function choose(keys: Set<string | number>) {
		for (const v of found)
			if (keys.has(v.key)) off.delete(v);
			else off.add(v);
		send();
	}
	/** The values that the search shows, and no other one. */
	function only() {
		listed = true;
		off.clear();
		const keep = new Set<FilterValue>(found);
		for (const v of all) if (!keep.has(v)) off.add(v);
		send();
	}

	const coarse = matchMedia('(pointer:coarse)').matches;
	const size = coarse ? 44 : 30;
	const MAX = coarse ? 264 : 225;
	// The list is as tall as all its values, up to a limit. A search does not change it, so nothing moves.
	// A tree of dates gives its own height: it grows as it opens.
	const rows = $derived((compact ? found : all).length);
	const height = $derived(ready ? Math.min(MAX, Math.max(1, rows) * size + 2) : MAX);
	const fits = $derived(ready && nested && !needle);

	let box = $state<HTMLElement>();
	const toList = () =>
		box
			?.querySelector<HTMLElement>('[role=option],[role=treeitem]')
			?.focus({ preventScroll: true });
</script>

<SearchField.Root bind:value={search} class="hkg-search">
	<SearchField.Input
		class="hkg-in"
		aria-label={words.search}
		placeholder={words.search}
		onkeydown={(e) => {
			if (e.key === 'ArrowDown') {
				e.preventDefault();
				toList();
			}
		}}
	/>
	<SearchField.Clear class="hkg-search-clear" aria-label={words.clearSearch}>
		<Icon name="close" />
	</SearchField.Clear>
</SearchField.Root>
<!-- `Enter` also selects all here: a checkbox alone takes only `Space`. -->
<Checkbox.Root
	class="hkg-btn hkg-row"
	checked={everything === 'true'}
	indeterminate={everything === 'mixed'}
	controlledChecked
	controlledIndeterminate
	disabled={!found.length}
	onCheckedChange={() => set(found, everything !== 'true')}
	onkeydown={(e) => {
		if (e.key === 'Enter' && found.length) set(found, everything !== 'true');
	}}
>
	<span class="hkg-box" data-state={everything} aria-hidden="true"></span>
	{words.selectAll}
</Checkbox.Root>
{#if needle && found.length}
	<div class="hkg-results">
		<Button.Root class="hkg-btn" onclick={only}>{words.onlyResults}</Button.Root>
		<Button.Root class="hkg-btn" onclick={() => set(found, true)}>{words.addResults}</Button.Root>
	</div>
{/if}
<div
	class="hkg-values"
	style={fits ? undefined : `height:${height}px`}
	bind:this={box}
	aria-busy={!ready || undefined}
>
	{#if !ready}
		<p role="status">{words.loading}</p>
	{:else if !found.length}
		<p role="status">{words.noValues}</p>
	{:else if nested && !needle}
		<DateTree
			name={col.name}
			values={all}
			{off}
			{version}
			{set}
			{size}
			height={MAX}
			{format}
			counts={!kit.partial()}
			locale={kit.locale()}
		/>
	{:else}
		<ListBox.Root
			class="hkg-list-box"
			aria-label={col.name}
			selectionMode="multiple"
			items={found}
			getItemKey={(v) => v.key}
			getItemText={(v) => v.label}
			value={checked}
			controlledValue
			onChange={choose}
			virtualizer={{ rowHeight: size }}
		>
			{#snippet children(v)}
				<ListBox.Item id={v.key} textValue={v.label} class="hkg-value" style="height:{size}px">
					<span class="hkg-box" aria-hidden="true"></span>
					<span class="hkg-label">{v.label}</span>
					{#if !kit.partial()}<span class="hkg-count">{format.format(v.count)}</span>{/if}
				</ListBox.Item>
			{/snippet}
		</ListBox.Root>
	{/if}
</div>
