<script>
	import { Switch } from '@human-kit/ui/switch';

	let { tick = 0 } = $props();
</script>

<Switch.Root aria-label="Notifications {tick}" disabled={tick % 2 === 1}>
	<Switch.Thumb />
</Switch.Root>
