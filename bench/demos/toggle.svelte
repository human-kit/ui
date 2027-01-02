<script>
	import { Toggle } from '@human-kit/ui/toggle';

	let { tick = 0 } = $props();
</script>

<Toggle.Root value="bold" aria-label="Bold {tick}" disabled={tick % 2 === 1}>B</Toggle.Root>
