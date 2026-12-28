<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { defineColumn, Grid, gridFor } from '@human-kit/ui/grid';
	import { ranges } from '@human-kit/ui/grid/range';
	import { rowNumbers } from '@human-kit/ui/grid/row-numbers';
	import { GridStatusBar } from '@human-kit/ui/grid/status-bar';
	import { whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import { createLog, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	const started = performance.now();
	// The rows hold only a number. Each of the other 200 values is calculated when its cell shows.
	const rows = Array.from({ length: 100_000 }, (_, i) => ({ id: i + 1 }));
	const columns = [
		rowNumbers({ width: 84 }),
		...Array.from({ length: 200 }, (_, day) =>
			defineColumn(rows, {
				id: `day${day + 1}`,
				header: `D${day + 1}`,
				align: 'right',
				width: 80,
				sortable: true,
				accessor: (row) => (row.id * 37 + (day + 1) * 101) % 1000
			})
		)
	];
	// With the columns, the handle also knows the ids that are not fields.
	const grid = gridFor(rows, { ranges }, columns);
	const built = Math.round(performance.now() - started);

	const jump = (row: number, column: `day${number}`) => {
		const from = performance.now();
		grid.focus(row, column);
		requestAnimationFrame(() =>
			log.add(
				`${t('Fila', 'Row')} ${whole(row + 1)} · ${column}: ${Math.round(performance.now() - from)} ms`
			)
		);
	};
</script>

<Section id="speed" {log}>
	<div class="k-bar">
		<Button.Root class="k-btn" onclick={() => jump(0, 'day1')}
			>{t('Primera celda', 'First cell')}</Button.Root
		>
		<Button.Root class="k-btn" onclick={() => jump(49_999, 'day100')}
			>{t('El medio', 'Middle')}</Button.Root
		>
		<Button.Root class="k-btn" onclick={() => jump(99_999, 'day200')}
			>{t('Última celda', 'Last cell')}</Button.Root
		>
		<span class="k-note">
			<bdi>{whole(20_000_000)} {t('celdas', 'cells')}</bdi> ·
			{t('datos armados en', 'data built in')}
			<bdi>{built} ms</bdi>
		</span>
	</div>

	<div class="flex min-w-0 flex-col">
		<Grid
			{grid}
			aria-label={t('Valores por día', 'Values per day')}
			class="demo-grid"
			style="height: min(34rem, 70dvh)"
			rowHeight={rowHeight()}
		/>
		<GridStatusBar {grid} />
	</div>
</Section>
