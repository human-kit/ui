<script>
	import { Slider } from '@human-kit/ui/slider';

	let { tick = 0 } = $props();
</script>

<Slider.Root name="volume" defaultValue={50} disabled={tick % 2 === 1}>
	<Slider.Label>Volume {tick}</Slider.Label>
	<Slider.Output />
	<Slider.Track style="position: relative; width: 240px; height: 16px">
		<Slider.Fill />
		<Slider.Thumb style="width: 16px; height: 16px" />
	</Slider.Track>
</Slider.Root>
