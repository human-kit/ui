<script lang="ts">
	import { filtering } from './filter/index.js';
	import { grouping } from './group/index.js';
	import { GridPagination, pagination } from './pagination/index.js';
	import { rowNumbers } from './row-numbers/index.js';
	import { Grid, gridFor } from './index.js';

	let {
		locale = 'en-US',
		server = false,
		grouped = false
	}: { locale?: string; server?: boolean; grouped?: boolean } = $props();
	const all = Array.from({ length: 230 }, (_, i) => ({
		id: i,
		name: `Person ${i}`,
		team: i < 100 ? 'A' : 'B'
	}));
	let page = $state(1);
	let size = $state<number | 'auto'>(20);
	let quick = $state('');
	let height = $state(300);
	const asked: number[] = [];
	const items = $derived(server ? all.slice((page - 1) * 20, page * 20) : all);
	const grid = gridFor(() => items, {
		pagination,
		filtering,
		grouping: (() => grouped)() ? grouping : undefined
	});
	Object.assign(globalThis, {
		pagesTest: {
			asked,
			grid,
			get page() {
				return page;
			},
			set page(next) {
				page = next;
			},
			set quick(text: string) {
				quick = text;
			},
			set size(next: number | 'auto') {
				size = next;
			},
			set height(next: number) {
				height = next;
			}
		}
	});
</script>

<Grid
	{grid}
	bind:page
	defaultGroupBy={grouped ? ['team'] : []}
	pageSize={size}
	onPageSizeChange={(next) => (size = next)}
	onPageChange={(next) => asked.push(next)}
	totalRows={server ? all.length : undefined}
	quickFilter={quick}
	aria-label="People"
	{locale}
	style="height:{height}px;width:500px"
	rowHeight={30}
	columns={[
		rowNumbers(),
		{ accessorKey: 'name', header: 'Name', width: 200 },
		{ accessorKey: 'team', header: 'Team', width: 100 }
	]}
/>
<GridPagination {grid} pageSizes={[20, 100, 'auto']} />
