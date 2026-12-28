<script lang="ts">
	import { charting } from './chart/index.js';
	import { filtering } from './filter/index.js';
	import { grouping } from './group/index.js';
	import { menus } from './menu/index.js';
	import { pivoting } from './pivot/index.js';
	import { ranges } from './range/index.js';
	import { GridSideBar, type SideBarState } from './side-bar/index.js';
	import { GridStatusBar } from './status-bar/index.js';
	import { Grid, gridFor } from './index.js';

	let {
		locale,
		side,
		dir = 'ltr',
		saved,
		log = [],
		narrow = false
	}: {
		locale?: string;
		side?: 'left' | 'right';
		dir?: 'ltr' | 'rtl';
		saved?: SideBarState;
		log?: unknown[];
		narrow?: boolean;
	} = $props();

	const COUNTRIES = ['Argentina', 'Chile', 'Peru'];
	const items = Array.from({ length: 12 }, (_, i) => ({
		id: i,
		country: COUNTRIES[i % 3]!,
		status: i % 2 ? 'paid' : 'open',
		total: (i + 1) * 10
	}));
	const grid = gridFor(() => items, { charting, ranges, filtering, menus, grouping, pivoting });
	// svelte-ignore state_referenced_locally
	let sideBar = $state.raw(saved);

	// The server renders it too, with no window.
	Object.assign(globalThis, {
		sided: () => ({
			grid,
			get value() {
				return sideBar;
			},
			set: (next: SideBarState) => (sideBar = next)
		})
	});
</script>

<div {dir} style="width:{narrow ? 460 : 1000}px">
	<GridSideBar
		{grid}
		{side}
		bind:value={sideBar}
		onChange={(next) => log.push(next)}
		panels={[{ id: 'notes', label: 'Notes', content: notes }]}
		data-testid="side-bar"
	>
		<Grid
			{grid}
			aria-label="Orders"
			{locale}
			selectionMode="multiple"
			getKey={(order) => order.id}
			style="height:360px"
			rowHeight={28}
			columns={[
				{ accessorKey: 'country', header: 'Country' },
				{ accessorKey: 'status', header: 'Status' },
				{ accessorKey: 'total', header: 'Total', aggregate: 'sum' }
			]}
		/>
	</GridSideBar>
	<GridStatusBar {grid}>
		{#snippet start()}<span>Start</span>{/snippet}
		{#snippet end()}<button>Refresh</button>{/snippet}
	</GridStatusBar>
</div>
{#snippet notes()}<p>Notes of the application.</p>
	<input aria-label="A note" />{/snippet}
