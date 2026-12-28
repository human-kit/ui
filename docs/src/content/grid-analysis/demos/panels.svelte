<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { grouping } from '@human-kit/ui/grid/group';
	import { menus } from '@human-kit/ui/grid/menu';
	import { ranges } from '@human-kit/ui/grid/range';
	import { GridSideBar } from '@human-kit/ui/grid/side-bar';
	import { GridStatusBar } from '@human-kit/ui/grid/status-bar';

	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const teams = ['Design', 'Sales', 'Support', 'Engineering'];
	const names = ['Ada', 'Grace', 'Alan', 'Edsger', 'Barbara', 'Donald', 'Radia', 'Ken'];
	const people = Array.from({ length: 300 }, (_, i) => ({
		id: i + 1,
		name: `${names[i % 8]} ${1 + (i % 45)}`,
		team: teams[(i * 3) % 4],
		country: countries[(i * 7) % 4],
		salary: 30_000 + ((i * 7919) % 500) * 100
	}));
	const money = new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: 'USD',
		maximumFractionDigits: 0
	});

	const grid = gridFor(people, { menus, filtering, grouping, ranges });
</script>

<div class="flex w-full min-w-0 flex-col">
	<GridSideBar {grid}>
		<Grid
			{grid}
			aria-label="People"
			class="demo-grid"
			style="height: 380px"
			selectionMode="multiple"
			columns={[
				{ id: 'select', kind: 'selection', width: 44 },
				{ accessorKey: 'name', header: 'Name', rowHeader: true, width: '1fr', minWidth: 130 },
				{ accessorKey: 'team', header: 'Team', width: 120, filter: 'set' },
				{ accessorKey: 'country', header: 'Country', width: 120, filter: 'set' },
				{
					accessorKey: 'salary',
					header: 'Salary',
					align: 'right',
					width: 110,
					aggregate: 'avg',
					format: (salary) => money.format(salary)
				}
			]}
		/>
	</GridSideBar>
	<GridStatusBar {grid} />
</div>
