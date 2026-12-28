<script lang="ts">
	import { Button, Slider } from '@human-kit/ui';
	import { sparklineCell } from '@human-kit/ui/chart/sparkline';
	import { defineColumns, Grid, gridFor } from '@human-kit/ui/grid';
	import { cellFlash } from '@human-kit/ui/grid/flash';
	import { transactions } from '@human-kit/ui/grid/transactions';
	import { onMount } from 'svelte';
	import { customers, money, products, signed, whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import { createLog, narrow, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	// The stock of each product in each city. It changes while you read it.
	const rows = Array.from({ length: 500 }, (_, i) => {
		const item = products[i % products.length];
		const price = Math.round(item.price * (0.9 + ((i * 7) % 20) / 100));
		return {
			id: i + 1,
			product: item.product,
			city: customers[(i * 5 + Math.floor(i / products.length)) % customers.length].city,
			stock: 40 + ((i * 37) % 400),
			price,
			change: Math.sin(i * 2.4) * 4,
			history: Array.from({ length: 20 }, (_, k) => price * (1 + Math.sin(i + k / 2) / 20))
		};
	});
	const grid = gridFor(() => rows, { transactions, cellFlash });

	let rate = $state(500);
	let running = $state(true);
	let fps = $state(0);
	let worst = $state(0);
	let sent = $state(0);

	onMount(() => {
		const live = rows.slice();
		let last = performance.now();
		let since = last;
		let frames = 0;
		let slow = 0;
		let due = 0;
		let frame = 0;
		const tick = (now: number) => {
			const gap = now - last;
			last = now;
			frames += 1;
			slow = Math.max(slow, gap);
			if (running && grid.mounted) {
				due += (rate * Math.min(gap, 100)) / 1000;
				const count = Math.floor(due);
				due -= count;
				const update = [];
				for (let n = 0; n < count; n++) {
					const i = Math.floor(Math.random() * live.length);
					const row = live[i];
					const price = Math.max(1, Math.round(row.price * (1 + (Math.random() - 0.5) / 12)));
					live[i] = {
						...row,
						price,
						change: (price / row.history[0] - 1) * 100,
						stock: Math.max(0, row.stock + Math.floor(Math.random() * 11) - 5),
						history: [...row.history.slice(1), price]
					};
					update.push(live[i]);
				}
				if (count) {
					grid.transactions.push({ update });
					sent += count;
				}
			}
			if (now - since >= 500) {
				fps = Math.round((frames * 1000) / (now - since));
				worst = Math.round(slow);
				since = now;
				frames = 0;
				slow = 0;
			}
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	});

	let columns = $derived(
		defineColumns(rows, [
			{
				accessorKey: 'product',
				header: t('Producto', 'Product'),
				width: narrow.current ? 134 : 210,
				rowHeader: true
			},
			{ accessorKey: 'city', header: t('Ciudad', 'City'), defaultWidth: 130, resizable: true },
			{
				accessorKey: 'price',
				header: t('Precio', 'Price'),
				align: 'right',
				width: narrow.current ? 116 : 130,
				flash: 'arrow',
				format: (value) => money(value)
			},
			{
				accessorKey: 'change',
				header: t('Cambio', 'Change'),
				align: 'right',
				width: narrow.current ? 90 : 110,
				flash: false,
				format: (value) => signed(value)
			},
			{
				accessorKey: 'stock',
				header: 'Stock',
				align: 'right',
				defaultWidth: 110,
				resizable: true,
				flash: 'arrow',
				format: (value) => whole(value)
			},
			{
				accessorKey: 'history',
				header: t('Últimos precios', 'Last prices'),
				width: '1fr',
				minWidth: 180,
				flash: false,
				cell: sparklineCell({ type: 'line' })
			}
		])
	);
</script>

<Section id="live" {log}>
	<div class="k-bar k-wrap">
		<Button.Root
			class="k-btn k-btn-primary w-28"
			onclick={() => {
				running = !running;
				log.add(running ? t('En marcha', 'Running') : t('En pausa', 'Paused'));
			}}
		>
			{running ? t('Pausar', 'Pause') : t('Seguir', 'Resume')}
		</Button.Root>
		<Slider.Root
			value={rate}
			min={0}
			max={20000}
			step={500}
			onChange={(next) => (rate = Number(next))}
			class="k-field w-full max-w-96"
		>
			<Slider.Label class="k-label">{t('Cambios por segundo', 'Changes per second')}</Slider.Label>
			<Slider.Track
				class="bg-border relative mx-2 h-1.5 min-w-0 flex-1 cursor-pointer before:absolute before:-inset-y-4 before:inset-x-0"
			>
				<Slider.Fill class="bg-foreground h-full" />
				<Slider.Thumb
					class="border-foreground bg-background z-1 size-4 rounded-full border-2 outline-none data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2"
				/>
			</Slider.Track>
			<span class="k-note min-w-8">{whole(rate)}</span>
		</Slider.Root>
		<dl class="k-note m-0 flex flex-wrap gap-x-4">
			<div class="flex gap-1">
				<dt>{t('Cuadros/s', 'Frames/s')}</dt>
				<dd class="text-foreground m-0 w-8 font-semibold">{fps}</dd>
			</div>
			<div class="flex gap-1">
				<dt>{t('Peor cuadro', 'Worst frame')}</dt>
				<dd class="text-foreground m-0 w-14 font-semibold"><bdi>{worst} ms</bdi></dd>
			</div>
			<div class="flex gap-1">
				<dt>{t('Aplicados', 'Applied')}</dt>
				<dd class="text-foreground m-0 w-20 font-semibold">{whole(sent)}</dd>
			</div>
		</dl>
	</div>

	<Grid
		{grid}
		hiddenColumns={narrow.current ? ['city'] : []}
		{columns}
		aria-label={t('Stock en vivo', 'Live stock')}
		class="demo-grid"
		style="height: min(33rem, 70dvh)"
		rowHeight={rowHeight()}
	/>
</Section>
