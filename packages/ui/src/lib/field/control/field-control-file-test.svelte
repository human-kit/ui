<script lang="ts">
	import { Field } from '../index.js';
	import { Form } from '../../form/index.js';

	let files = $state.raw<File[]>([]);

	const choose = (name: string) => (files = [new File([name], name)]);
	const validate = (value: unknown) =>
		(value as File[]).some((file) => file.name.endsWith('.exe')) ? 'Not a picture' : null;
</script>

<Form.Root validateOn="change">
	<Field.Root name="picture" {validate}>
		<Field.Label>Picture</Field.Label>
		<Field.Control value={files}>
			{#snippet children({ id })}
				<button {id} type="button" onclick={() => choose('a.exe')}>Choose a.exe</button>
				<button type="button" onclick={() => choose('a.png')}>Choose a.png</button>
			{/snippet}
		</Field.Control>
		<Field.Error data-testid="error" />
	</Field.Root>
</Form.Root>
