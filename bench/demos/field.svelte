<script>
	import { Field } from '@human-kit/ui/field';
	import { Input } from '@human-kit/ui/input';

	let { tick = 0 } = $props();
</script>

<Field.Root name="email" required disabled={tick % 2 === 1}>
	<Field.Label>Email {tick}</Field.Label>
	<Input type="email" />
	<Field.Description>The address of your account.</Field.Description>
	<Field.Error />
</Field.Root>
