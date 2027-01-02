<script>
	import { PreviewCard } from '@human-kit/ui/preview-card';

	let { tick = 0 } = $props();
</script>

<PreviewCard.Root openDelay={0}>
	<PreviewCard.Trigger href="#guide-{tick}">accessibility guide {tick}</PreviewCard.Trigger>
	<PreviewCard.Content>
		<PreviewCard.Arrow />
		<p>The keys, the focus and the names that each component gives you.</p>
	</PreviewCard.Content>
</PreviewCard.Root>
