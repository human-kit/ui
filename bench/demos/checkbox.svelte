<script>
	import { Checkbox } from '@human-kit/ui/checkbox';

	let { tick = 0 } = $props();
</script>

<Checkbox.Root aria-label="Accept terms {tick}" disabled={tick % 2 === 1}>
	<Checkbox.Indicator>✓</Checkbox.Indicator>
</Checkbox.Root>
