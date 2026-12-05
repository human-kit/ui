<script lang="ts">
	import { Checkbox } from '../checkbox/index.js';
	import { CheckboxGroup } from '../checkbox-group/index.js';
	import { RadioGroup } from '../radio-group/index.js';

	let colors = $state(['red']);
	let size = $state('medium');
</script>

<div id="checkbox">
	<Checkbox.Root aria-label="Terms" data-extra="yes" defaultChecked>
		<Checkbox.Indicator>✓</Checkbox.Indicator>
	</Checkbox.Root>
</div>

<div id="group">
	<CheckboxGroup.Root bind:value={colors} aria-label="Colors">
		<CheckboxGroup.Item value="red" aria-label="Red">
			<CheckboxGroup.Indicator>✓</CheckboxGroup.Indicator>
		</CheckboxGroup.Item>
		<CheckboxGroup.Item value="blue" aria-label="Blue">
			<CheckboxGroup.Indicator>✓</CheckboxGroup.Indicator>
		</CheckboxGroup.Item>
	</CheckboxGroup.Root>
	<output data-testid="colors">{colors.join(',')}</output>
</div>

<div id="radio">
	<RadioGroup.Root bind:value={size} name="size">
		<RadioGroup.Label>Size</RadioGroup.Label>
		<RadioGroup.Item value="small"
			><RadioGroup.Indicator>•</RadioGroup.Indicator>Small</RadioGroup.Item
		>
		<RadioGroup.Item value="medium"
			><RadioGroup.Indicator>•</RadioGroup.Indicator>Medium</RadioGroup.Item
		>
	</RadioGroup.Root>
	<output data-testid="size">{size}</output>
</div>
