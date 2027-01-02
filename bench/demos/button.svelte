<script>
	import { Button } from '@human-kit/ui/button';

	let { tick = 0 } = $props();
	let count = $state(0);
</script>

<Button.Root disabled={tick % 2 === 1} onclick={() => count++}>Save {count + tick}</Button.Root>
