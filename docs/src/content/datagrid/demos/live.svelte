<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { cellFlash } from '@human-kit/ui/grid/flash';
	import { transactions } from '@human-kit/ui/grid/transactions';

	const prices = Array.from({ length: 200 }, (_, i) => ({
		id: i + 1,
		product: `Product ${i + 1}`,
		price: 100 + ((i * 37) % 400),
		stock: 20 + ((i * 13) % 90)
	}));
	const grid = gridFor(prices, { transactions, cellFlash });
	let running = $state(false);

	$effect(() => {
		if (!running) return;
		const live = prices.slice();
		const timer = setInterval(() => {
			const update = Array.from({ length: 20 }, () => {
				const i = Math.floor(Math.random() * live.length);
				const change = Math.round((Math.random() - 0.5) * 12);
				live[i] = {
					...live[i],
					price: Math.max(1, live[i].price + change),
					stock: Math.max(0, live[i].stock - Math.sign(change))
				};
				return live[i];
			});
			grid.transactions.push({ update });
		}, 200);
		return () => clearInterval(timer);
	});

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Button.Root onclick={() => (running = !running)} class={button}>
			{running ? 'Pause' : 'Start'}
		</Button.Root>
		<span class="text-sm text-neutral-600 dark:text-neutral-400">100 changes each second</span>
	</div>

	<Grid
		{grid}
		aria-label="Prices"
		class="demo-grid"
		style="height: 320px"
		columns={[
			{ accessorKey: 'product', header: 'Product', rowHeader: true, width: '1fr', minWidth: 110 },
			{ accessorKey: 'price', header: 'Price', align: 'right', width: 120, flash: 'arrow' },
			{ accessorKey: 'stock', header: 'Stock', align: 'right', width: 110 }
		]}
	/>
</div>
