<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import { Chart, Checkbox } from '@human-kit/ui';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';

	type Traffic = { month: Date; source: string; visits: number };
	const sources: Record<string, number[]> = {
		Search: [30, 34, 33, 38, 42, 45, 44, 49],
		Direct: [12, 14, 15, 15, 18, 20, 22, 21],
		Social: [6, 9, 8, 12, 11, 15, 17, 19]
	};
	const data: Traffic[] = Object.entries(sources).flatMap(([source, values]) =>
		values.map((visits, i) => ({ month: new Date(2025, i, 1), source, visits }))
	);

	let stacked = $state(true);
	const uid = $props.id();
</script>

<div class="flex w-full flex-col gap-3">
	<div class="flex items-center gap-2 text-sm text-foreground">
		<Checkbox.Root
			id={`${uid}-toggle`}
			checked={stacked}
			onCheckedChange={(next) => (stacked = next)}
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
		x="month"
		y="visits"
		series="source"
		xScale={{ type: scaleTime }}
		class="demo-chart"
	>
		<Chart.Title>Visits per source, in thousands</Chart.Title>
		<Chart.Plot>
			<!-- Before the guides: on the server, a guide sees only the values of the marks before it. -->
			<Chart.Area {stacked} />
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
		</Chart.Plot>
		<Chart.Legend />
		<Chart.Tooltip mode="x" />
		<Chart.DataTable />
	</Chart.Root>
</div>
