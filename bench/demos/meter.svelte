<script>
	import { Meter } from '@human-kit/ui/meter';

	let { tick = 0 } = $props();
</script>

<Meter.Root value={40 + (tick % 20)} low={35} high={75}>
	<Meter.Label>Processor</Meter.Label>
	<Meter.Value />
	<Meter.Track>
		<Meter.Indicator />
	</Meter.Track>
</Meter.Root>
