<script lang="ts">
	import { Field } from '../index.js';
	import { Form } from '../../form/index.js';

	let color = $state('');
</script>

<Form.Root onSubmit={() => {}}>
	<Field.Root name="color" required>
		<Field.Label>Color</Field.Label>
		<!-- A control that is not native: it reports its value. -->
		<Field.Control value={color}>
			{#snippet children({ name, disabled, required, ...props })}
				<button
					type="button"
					{...props}
					{disabled}
					data-testid="control"
					onclick={() => (color = 'red')}
				>
					{color || 'None'}
				</button>
				<input type="hidden" {name} value={color} data-required={required} />
			{/snippet}
		</Field.Control>
		<Field.Error data-testid="error" />
	</Field.Root>
	<button>Save</button>
</Form.Root>
