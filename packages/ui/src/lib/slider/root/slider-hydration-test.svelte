<script lang="ts">
	import { Slider } from '../index.js';

	let { defaultValue = 30, name = 'volume' }: { defaultValue?: number; name?: string } = $props();
</script>

<Slider.Root {defaultValue} {name} data-testid="root">
	<Slider.Label>Volume</Slider.Label>
	<Slider.Output data-testid="output" />
	<Slider.Output data-testid="custom-output">
		{#snippet children(state)}<b>{state.text} %</b>{/snippet}
	</Slider.Output>
	<Slider.Track data-testid="track" style="width: 200px; height: 8px;">
		<Slider.Fill data-testid="fill" />
		<Slider.Thumb data-testid="thumb">
			{#snippet children(state)}<i data-testid="thumb-text">{state.value}</i>{/snippet}
		</Slider.Thumb>
	</Slider.Track>
</Slider.Root>
