<script lang="ts">
	import { Meter, type MeterContext } from '../index.js';

	let meter = $state<MeterContext>();
</script>

<!-- One reader comes before the meter that it reads. -->
<p data-testid="before" data-percent={meter?.percent}></p>
<Meter.Root bind:context={meter} value={68} aria-label="Processor">
	<p data-testid="inside" data-percent={meter?.percent}></p>
</Meter.Root>
