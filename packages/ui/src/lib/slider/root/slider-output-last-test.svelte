<script lang="ts">
	import { Slider } from '../index.js';
</script>

<Slider.Root defaultValue={[25, 45]} aria-label="Range">
	<Slider.Track>
		<Slider.Thumb />
		<Slider.Thumb />
	</Slider.Track>
	<Slider.Output data-testid="output" />
</Slider.Root>
