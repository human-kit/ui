<script lang="ts">
	import { Chart, Popover } from '@human-kit/ui';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';
	import { Sparkline } from '@human-kit/ui/chart/sparkline';

	const history = Array.from({ length: 60 }, (_, index) => ({
		day: new Date(2026, 6, index + 1),
		close: Math.round((140 + index * 0.4 + 12 * Math.sin(index / 6)) * 10) / 10
	}));
</script>

<Popover.Root>
	<Popover.Trigger
		class="demo-sparkline flex items-center gap-3 border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-900 outline-none hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 focus-visible:outline-solid dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
	>
		Acme
		<Sparkline
			values={history}
			x="day"
			y="close"
			yScale={{ zero: false }}
			name="Acme"
			width={120}
			height={24}
			tooltip={false}
		/>
	</Popover.Trigger>
	<Popover.Content
		aria-label="History of Acme"
		class="w-[min(30rem,calc(100vw-2rem))] border border-neutral-200 bg-white p-4 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
	>
		<Chart.Root
			data={history}
			x="day"
			y="close"
			xScale={{ type: scaleTime }}
			yScale={{ zero: false }}
			class="demo-chart"
			aria-label="History of Acme"
		>
			<Chart.Plot>
				<Chart.Grid />
				<Chart.Axis position="bottom" />
				<Chart.Axis position="left" />
				<Chart.Line />
			</Chart.Plot>
			<Chart.Tooltip />
			<Chart.DataTable visibility="screen-reader" />
		</Chart.Root>
	</Popover.Content>
</Popover.Root>
