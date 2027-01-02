<script>
	import { Rating } from '@human-kit/ui/rating';

	let { tick = 0 } = $props();
</script>

<Rating.Root defaultValue={3} disabled={tick % 2 === 1}>
	<Rating.Label>Quality {tick}</Rating.Label>
	{#each { length: 5 }, index (index)}
		<Rating.Item>★</Rating.Item>
	{/each}
</Rating.Root>
