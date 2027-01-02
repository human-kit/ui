<script>
	import { Input } from '@human-kit/ui/input';
	import { Label } from '@human-kit/ui/label';

	let { tick = 0 } = $props();
	const uid = $props.id();
</script>

<Label for="{uid}-email">Email {tick}</Label>
<Input id="{uid}-email" type="email" disabled={tick % 2 === 1} />
