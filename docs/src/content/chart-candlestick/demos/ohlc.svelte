<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const prices = [
		[102, 108, 100, 106],
		[106, 111, 104, 109],
		[109, 110, 101, 103],
		[103, 107, 99, 100],
		[100, 105, 97, 104],
		[104, 113, 103, 112],
		[112, 118, 110, 116],
		[116, 117, 109, 111],
		[111, 116, 108, 115],
		[115, 123, 114, 121]
	];
	// The market is closed at the weekend, thus the days are categories and have no gaps.
	const data = prices.map(([open, high, low, close], i) => ({
		day: `Mar ${2 + i + Math.floor(i / 5) * 2}`,
		open,
		high,
		low,
		close
	}));
</script>

<Chart.Root xScale={{ type: scaleBand }} yScale={{ zero: false }} class="demo-chart">
	<Chart.Title>Price of a share, two weeks</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" label="Price ($)" />
		<Chart.Candlestick {data} x="day" y="close" open="open" high="high" low="low" shape="ohlc" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
