<script>
	import { Clock } from '@human-kit/ui/clock';

	let { tick = 0 } = $props();
	const value = $derived(`14:${30 + (tick % 10)}`);
</script>

<Clock.Root {value} granularity="minute" hourCycle={24} aria-label="Time">
	{#snippet column(col)}
		<Clock.WheelColumn type={col.type}>
			{#snippet children(option, selected)}
				<Clock.WheelItem type={col.type} {option} {selected} />
			{/snippet}
		</Clock.WheelColumn>
	{/snippet}
	<Clock.Axis />
</Clock.Root>
