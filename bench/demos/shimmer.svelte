<script>
	import { Shimmer } from '@human-kit/ui/shimmer';

	let { tick = 0 } = $props();
</script>

<Shimmer.Root active={tick % 2 === 0}>
	<Shimmer.Text>Thinking {tick}</Shimmer.Text>
	<Shimmer.Elapsed />
</Shimmer.Root>
