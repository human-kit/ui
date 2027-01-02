<script>
	import { ColorPicker } from '@human-kit/ui/color-picker';

	let { tick = 0 } = $props();
	const value = $derived(tick % 2 ? '#cc6633' : '#3366cc');
</script>

<ColorPicker.Root {value}>
	<ColorPicker.Label>Brand color</ColorPicker.Label>
	<ColorPicker.Area style="position: relative; width: 160px; height: 100px">
		<ColorPicker.AreaThumb style="position: absolute; width: 12px; height: 12px" />
	</ColorPicker.Area>
	<ColorPicker.Preview style="display: inline-block; width: 24px; height: 24px" />
	<ColorPicker.Slider channel="hue" style="position: relative; width: 160px; height: 12px">
		<ColorPicker.SliderThumb style="position: absolute; width: 12px; height: 12px" />
	</ColorPicker.Slider>
	<ColorPicker.HexField />
</ColorPicker.Root>
