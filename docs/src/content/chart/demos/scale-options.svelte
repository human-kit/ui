<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import { Chart, Checkbox } from '@human-kit/ui';

	type Reading = { hour: number; temperature: number };
	const data: Reading[] = [18.2, 18.9, 19.6, 21.4, 22.8, 23.1, 22.4, 21.0].map(
		(temperature, i) => ({
			hour: 8 + i * 2,
			temperature
		})
	);

	let zero = $state(false);
	const uid = $props.id();
</script>

<div class="flex w-full flex-col gap-3">
	<div class="flex items-center gap-2 text-sm text-foreground">
		<Checkbox.Root
			id={`${uid}-toggle`}
			checked={zero}
			onCheckedChange={(next) => (zero = next)}
			class="touch-target inline-flex size-4 shrink-0 items-center justify-center border border-neutral-500 bg-white text-white outline-none transition-[color,background-color,border-color,opacity] duration-100 data-[pressed=true]:opacity-60 data-[pressed=true]:duration-0 data-[checked=true]:border-neutral-900 data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:border-neutral-500 dark:bg-neutral-900 dark:text-neutral-900 dark:data-[checked=true]:border-white dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
		>
			<Checkbox.Indicator class="contents">
				<CheckIcon class="size-3" />
			</Checkbox.Indicator>
		</Checkbox.Root>
		<label for="{uid}-toggle" class="cursor-pointer select-none">Start the y axis at zero</label>
	</div>
	<Chart.Root
		{data}
		x="hour"
		y="temperature"
		yScale={{ zero }}
		xFormat={(hour) => `${hour}:00`}
		yFormat={{ style: 'unit', unit: 'celsius', maximumFractionDigits: 1 }}
		height={240}
		class="demo-chart"
	>
		<Chart.Title>Temperature in the office</Chart.Title>
		<Chart.Plot>
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			<Chart.Line />
		</Chart.Plot>
		<Chart.Tooltip />
		<Chart.DataTable />
	</Chart.Root>
</div>
