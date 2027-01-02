<script lang="ts">
	import { Slider } from '../index.js';
	import type { SliderChangeDetails, SliderValue } from '../types.js';

	type Props = {
		defaultValue?: SliderValue;
		thumbNames?: string[];
		max?: number;
		step?: number;
		onChange?: (value: SliderValue, details: SliderChangeDetails) => void;
	};

	let { defaultValue = 0, thumbNames, max, step, onChange }: Props = $props();

	const thumbCount = $derived(Array.isArray(defaultValue) ? defaultValue.length : 1);
</script>

<form>
	<Slider.Root name="price" {defaultValue} {max} {step} {onChange} aria-label="Price">
		<Slider.Track data-testid="track" style="width: 200px; height: 8px;">
			<Slider.Fill />
			{#each { length: thumbCount } as _, i (i)}
				<Slider.Thumb name={thumbNames?.[i]} style="width: 16px; height: 16px;" />
			{/each}
		</Slider.Track>
	</Slider.Root>
</form>
