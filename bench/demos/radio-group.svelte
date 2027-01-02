<script>
	import { RadioGroup } from '@human-kit/ui/radio-group';

	let { tick = 0 } = $props();
</script>

<RadioGroup.Root name="size" defaultValue="medium" disabled={tick % 2 === 1}>
	<RadioGroup.Label>Size {tick}</RadioGroup.Label>
	<RadioGroup.Item value="small">
		<RadioGroup.Indicator>•</RadioGroup.Indicator>Small
	</RadioGroup.Item>
	<RadioGroup.Item value="medium">
		<RadioGroup.Indicator>•</RadioGroup.Indicator>Medium
	</RadioGroup.Item>
	<RadioGroup.Item value="large">
		<RadioGroup.Indicator>•</RadioGroup.Indicator>Large
	</RadioGroup.Item>
</RadioGroup.Root>
