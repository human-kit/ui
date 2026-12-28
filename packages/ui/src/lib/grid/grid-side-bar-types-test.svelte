<!--
	A check of the types of the side bar and the status bar. `pnpm check` reads this file. It does not run.
	Each wrong use has a directive, and `check` fails when it has no error.
-->
<script lang="ts">
	import { filtering } from './filter/index.js';
	import { menus } from './menu/index.js';
	import { ranges } from './range/index.js';
	import { defineState } from './data/state.js';
	import { GridSideBar } from './side-bar/index.js';
	import { GridStatusBar } from './status-bar/index.js';
	import { gridFor } from './index.js';

	let { orders, text }: { orders: { id: number; total: number }[]; text: string } = $props();

	const grid = gridFor(() => orders, { menus, filtering, ranges });
	const plain = gridFor(() => orders);
	const stored = defineState(['id', 'total']);
	// svelte-ignore state_referenced_locally
	let sideBar = $state.raw(stored.parse(text).values.sideBar);
	const save = () => stored.save({ sideBar });
</script>

<button onclick={save}>Save</button>

<GridSideBar {grid} bind:value={sideBar} />
<GridSideBar {grid} defaultOpen="columns" tools={['columns', 'filters']} />
<GridSideBar
	{grid}
	defaultOpen="notes"
	panels={[{ id: 'notes', label: 'Notes', content: notes }]}
	onChange={(value) => value.open?.toUpperCase()}
/>
<GridSideBar
	{grid}
	// @ts-expect-error The grid has no `pivoting`, so it has no panel of the pivot.
	defaultOpen="pivot"
/>
<GridSideBar
	{grid}
	// @ts-expect-error The grid has no `grouping`.
	tools={['groups']}
/>
<GridSideBar
	grid={plain}
	// @ts-expect-error A grid with no module has no panel of the library.
	defaultOpen="columns"
/>
<GridSideBar
	{grid}
	panels={[{ id: 'notes', label: 'Notes', content: notes }]}
	// @ts-expect-error No panel has this id.
	defaultOpen="other"
/>

<GridStatusBar {grid} />
<GridStatusBar grid={plain} />
<GridStatusBar
	// @ts-expect-error It takes a handle, not rows.
	grid={orders}
/>

{#snippet notes()}Notes{/snippet}
