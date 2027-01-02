<script>
	import { NumberField } from '@human-kit/ui/numberfield';

	let { tick = 0 } = $props();
</script>

<NumberField.Root defaultValue={42} min={0} max={100} step={1} disabled={tick % 2 === 1}>
	<NumberField.Group>
		<NumberField.Decrement>-</NumberField.Decrement>
		<NumberField.Input aria-label="Quantity {tick}" />
		<NumberField.Increment>+</NumberField.Increment>
	</NumberField.Group>
</NumberField.Root>
