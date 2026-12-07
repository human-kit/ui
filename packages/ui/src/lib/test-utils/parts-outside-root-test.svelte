<script lang="ts">
	import { Checkbox } from '../checkbox/index.js';
	import { Switch } from '../switch/index.js';
	import { RadioGroup } from '../radio-group/index.js';
	import { Slider } from '../slider/index.js';
	import { NumberField } from '../numberfield/index.js';

	let { part }: { part: string } = $props();
</script>

{#if part === 'checkbox-indicator'}
	<Checkbox.Indicator />
{:else if part === 'switch-thumb'}
	<Switch.Thumb />
{:else if part === 'radio-item'}
	<RadioGroup.Item value="a" aria-label="A" />
{:else if part === 'radio-indicator'}
	<RadioGroup.Indicator />
{:else if part === 'radio-label'}
	<RadioGroup.Label>Label</RadioGroup.Label>
{:else if part === 'slider-thumb'}
	<Slider.Thumb aria-label="Thumb" />
{:else if part === 'slider-track'}
	<Slider.Track />
{:else if part === 'slider-fill'}
	<Slider.Fill />
{:else if part === 'slider-label'}
	<Slider.Label>Label</Slider.Label>
{:else if part === 'slider-output'}
	<Slider.Output />
{:else if part === 'number-input'}
	<NumberField.Input aria-label="Input" />
{:else if part === 'number-increment'}
	<NumberField.Increment />
{:else if part === 'number-decrement'}
	<NumberField.Decrement />
{:else if part === 'number-group'}
	<NumberField.Group />
{:else if part === 'number-scrub-area'}
	<NumberField.ScrubArea />
{/if}
