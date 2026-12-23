<script lang="ts">
	import { Chart, Slider } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	type Vote = { option: string; votes: number };
	const data: Vote[] = [
		{ option: 'Red', votes: 12 },
		{ option: 'Green', votes: 19 },
		{ option: 'Blue', votes: 27 },
		{ option: 'Gray', votes: 8 }
	];

	let padding = $state(0.2);
</script>

<div class="flex w-full flex-col gap-3">
	<Slider.Root
		bind:value={padding}
		max={0.9}
		step={0.1}
		formatOptions={{ minimumFractionDigits: 1 }}
		class="flex w-56 flex-col gap-2"
	>
		<div class="flex items-center justify-between text-sm text-foreground">
			<Slider.Label>Padding</Slider.Label>
			<Slider.Output class="tabular-nums" />
		</div>
		<Slider.Track
			class="touch-target h-1.5 w-full cursor-pointer rounded-full bg-neutral-200 dark:bg-neutral-700"
		>
			<Slider.Fill class="h-full rounded-full bg-neutral-900 dark:bg-white" />
			<Slider.Thumb
				class="touch-target z-1 size-4 rounded-full border-2 border-neutral-900 bg-white outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:border-white dark:bg-neutral-900 dark:data-[focus-visible=true]:outline-white"
			/>
		</Slider.Track>
	</Slider.Root>
	<Chart.Root
		{data}
		x="option"
		y="votes"
		xScale={{ type: scaleBand, padding }}
		height={220}
		class="demo-chart"
	>
		<Chart.Title>Votes per color</Chart.Title>
		<Chart.Plot>
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			<Chart.Bar />
		</Chart.Plot>
		<Chart.Tooltip />
		<Chart.DataTable />
	</Chart.Root>
</div>
