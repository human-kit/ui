<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { defineColumn, Grid, gridFor } from '@human-kit/ui/grid';
	import { rowNumbers } from '@human-kit/ui/grid/row-numbers';

	// The rows hold only a number. Each of the other 200 values is calculated when its cell shows.
	const rows = Array.from({ length: 100_000 }, (_, i) => ({ id: i + 1 }));
	const columns = [
		rowNumbers(),
		...Array.from({ length: 200 }, (_, day) =>
			defineColumn(rows, {
				id: `day${day + 1}`,
				header: `Day ${day + 1}`,
				align: 'right',
				width: 80,
				accessor: (row) => (row.id * 37 + (day + 1) * 101) % 1000
			})
		)
	];
	// With the columns, the handle also knows the ids that are not fields.
	const grid = gridFor(rows, columns);

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Button.Root onclick={() => grid.focus(0, 'day1')} class={button}>First cell</Button.Root>
		<Button.Root onclick={() => grid.focus(49_999, 'day100')} class={button}>Middle</Button.Root>
		<Button.Root onclick={() => grid.focus(99_999, 'day200')} class={button}>Last cell</Button.Root>
		<span class="text-sm text-neutral-600 dark:text-neutral-400"> 100,000 rows × 200 columns </span>
	</div>

	<Grid {grid} aria-label="Values per day" class="demo-grid" style="height: 360px" />
</div>
