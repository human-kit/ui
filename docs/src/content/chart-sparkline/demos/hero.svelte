<script lang="ts">
	import { Sparkline } from '@human-kit/ui/chart/sparkline';

	const days = Array.from({ length: 30 }, (_, index) => ({
		day: new Date(2026, 8, index + 1),
		close: Math.round((112 + index * 0.7 + 8 * Math.sin(index / 3)) * 10) / 10
	}));
	const orders = [12, 18, 9, 22, 27, 19, 31, 24, 29, 35];
	const cash = [6, 4, -3, -5, 2, 7, -2, 5, 8, 3];
	const teams = [42, 31, 24, 12];
	const games = [1, 1, -1, 1, 0, -1, 1, 1, 1, -1, 1, 1];
</script>

<div
	class="demo-sparkline grid w-full max-w-md grid-cols-[auto_minmax(0,1fr)] items-center gap-x-6 gap-y-5 text-sm"
>
	<span>Price</span>
	<Sparkline
		values={days}
		x="day"
		y="close"
		yScale={{ zero: false }}
		markers={['min', 'max', 'last']}
		height={36}
		name="Price"
	/>
	<span>Visitors</span>
	<Sparkline values={days} x="day" y="close" type="area" height={36} name="Visitors" />
	<span>Orders</span>
	<Sparkline values={orders} type="column" height={36} name="Orders" />
	<span>Cash flow</span>
	<Sparkline values={cash} type="column" baseline height={36} name="Cash flow" />
	<span>Teams</span>
	<Sparkline values={teams} type="bar" height={48} name="Teams" />
	<span>Games</span>
	<Sparkline values={games} type="win-loss" height={24} name="Games" />
</div>
