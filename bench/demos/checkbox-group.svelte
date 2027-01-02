<script>
	import { CheckboxGroup } from '@human-kit/ui/checkbox-group';

	let { tick = 0 } = $props();
	const uid = $props.id();
	const colors = [
		{ value: 'red', label: 'Red' },
		{ value: 'green', label: 'Green' },
		{ value: 'blue', label: 'Blue' }
	];
</script>

<CheckboxGroup.Root value={['red']} name="colors" aria-label="Colors {tick}">
	{#each colors as color (color.value)}
		<div>
			<CheckboxGroup.Item id="{uid}-{color.value}" value={color.value} disabled={tick % 2 === 1}>
				<CheckboxGroup.Indicator>✓</CheckboxGroup.Indicator>
			</CheckboxGroup.Item>
			<label for="{uid}-{color.value}">{color.label}</label>
		</div>
	{/each}
</CheckboxGroup.Root>
