<script lang="ts">
	import { gridTools } from './agent.js';
	import { untrack } from 'svelte';
	import { charting } from './chart/index.js';
	import { editing } from './edit/index.js';
	import { exporting } from './export/index.js';
	import { filtering } from './filter/index.js';
	import { createFormulas } from './formula/index.js';
	import { grouping } from './group/index.js';
	import { menus } from './menu/index.js';
	import { pagination } from './pagination/index.js';
	import { pivoting } from './pivot/index.js';
	import { ranges } from './range/index.js';
	import { multiSort } from './sort/index.js';
	import { Grid, gridFor, type GridAgentOptions } from './index.js';

	let {
		access,
		formula = false,
		agent,
		asked = [],
		answer = true,
		by
	}: {
		access?: 'read' | 'view';
		/** A grid with formulas has its rows in a sheet, and no pivot. */
		formula?: boolean;
		/** The `agent` prop of the grid. */
		agent?: GridAgentOptions;
		asked?: unknown[];
		answer?: boolean;
		by?: ('team' | 'name')[];
	} = $props();

	type Person = {
		id: number;
		team: string;
		name: string;
		salary: number;
		score: number;
		bonus: number;
		/** A field with no column. */
		passport: string;
	};
	/** 6 people in 2 teams. The salary is 1000 × the id, and the score is 10 × the id. */
	let items = $state.raw<Person[]>(
		[1, 2, 3, 4, 5, 6].map((id) => ({
			id,
			team: id % 2 ? 'North' : 'South',
			name: `Person ${id}`,
			salary: id * 1000,
			score: id * 10,
			bonus: 0,
			passport: `SECRET-${id}`
		}))
	);
	const columns = [
		{ accessorKey: 'team', header: 'Team', sortable: true },
		{ accessorKey: 'name', header: 'Name', sortable: true },
		{ accessorKey: 'salary', header: 'Salary', agent: false, sortable: true, aggregate: 'sum' },
		{ accessorKey: 'score', header: 'Score', aggregate: 'sum', edit: true },
		{ accessorKey: 'bonus', header: 'Bonus', edit: true }
	] as const;
	// The test sets this prop once.
	const sheets = untrack(() => formula);
	const sheet = sheets
		? createFormulas(
				untrack(() => items),
				{ formulas: { bonus: '[score]*2' } }
			)
		: undefined;
	const grid = gridFor(() => items, {
		charting,
		editing,
		exporting,
		filtering,
		grouping,
		menus,
		pagination,
		pivoting: sheets ? undefined : pivoting,
		ranges,
		sorting: multiSort,
		formulas: sheet
	});

	Object.assign(globalThis, {
		agentic: () => ({
			grid,
			items: () => items,
			tools: () =>
				gridTools(grid, {
					name: 'people',
					access,
					edit: { description: 'Changes people.', confirm: (c) => (asked.push(c), answer) },
					export: { confirm: (file) => (asked.push(file), answer) }
				})
		})
	});
</script>

<div style="width: 800px">
	<Grid
		{grid}
		{agent}
		{columns}
		aria-label="People"
		selectionMode="multiple"
		groupBy={by}
		defaultPageSize={50}
		rowHeight={28}
		style="height: 300px"
	/>
</div>
