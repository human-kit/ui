<script lang="ts">
	import { Field } from '../../field/index.js';
	import Input from '../../input/index.js';
	import { Form } from '../index.js';

	let rows = $state([0, 1]);
</script>

<Form.Root>
	{#each rows as row, index (row)}
		<Field.Root name="rows[{index}]" data-testid="row">
			<Field.Label>Row {row}</Field.Label>
			<Input />
			<button type="button" onclick={() => (rows = rows.filter((other) => other !== row))}>
				Remove {row}
			</button>
		</Field.Root>
	{/each}
</Form.Root>
