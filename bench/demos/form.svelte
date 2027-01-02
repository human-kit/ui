<script>
	import { Field } from '@human-kit/ui/field';
	import { Form } from '@human-kit/ui/form';
	import { Input } from '@human-kit/ui/input';

	let { tick = 0 } = $props();
</script>

<Form.Root validateOn="change" onSubmit={() => {}}>
	<Field.Root name="email" required>
		<Field.Label>Email {tick}</Field.Label>
		<Input type="email" />
		<Field.Error />
	</Field.Root>
	<Form.Error />
	<button type="submit">Create account</button>
</Form.Root>
