<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import { Chart, Checkbox } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	type Sale = { quarter: string; region: string; sales: number };
	const regions: Record<string, number[]> = {
		North: [24, 31, 28, 36],
		South: [18, 22, 27, 25],
		East: [12, 19, 15, 23]
	};
	const data: Sale[] = Object.entries(regions).flatMap(([region, values]) =>
		values.map((sales, i) => ({ quarter: `Q${i + 1}`, region, sales }))
	);

	let layout: 'grouped' | 'stacked' = $state('grouped');
	const uid = $props.id();
</script>

<div class="flex w-full flex-col gap-3">
	<div class="flex items-center gap-2 text-sm text-foreground">
		<Checkbox.Root
			id={`${uid}-toggle`}
			checked={layout === 'stacked'}
			onCheckedChange={(next) => (layout = next ? 'stacked' : 'grouped')}
			class="touch-target inline-flex size-4 shrink-0 items-center justify-center border border-neutral-500 bg-white text-white outline-none transition-[color,background-color,border-color,opacity] duration-100 data-[pressed=true]:opacity-60 data-[pressed=true]:duration-0 data-[checked=true]:border-neutral-900 data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:border-neutral-500 dark:bg-neutral-900 dark:text-neutral-900 dark:data-[checked=true]:border-white dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
		>
			<Checkbox.Indicator class="contents">
				<CheckIcon class="size-3" />
			</Checkbox.Indicator>
		</Checkbox.Root>
		<label for="{uid}-toggle" class="cursor-pointer select-none">Stacked</label>
	</div>
	<Chart.Root
		{data}
		x="quarter"
		y="sales"
		series="region"
		xScale={{ type: scaleBand }}
		class="demo-chart"
	>
		<Chart.Title>Sales per quarter, in units</Chart.Title>
		<Chart.Plot>
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			<Chart.Bar {layout} />
		</Chart.Plot>
		<Chart.Legend />
		<Chart.Tooltip />
		<Chart.DataTable />
	</Chart.Root>
</div>
