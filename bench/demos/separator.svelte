<script>
	import { Separator } from '@human-kit/ui/separator';

	let { tick = 0 } = $props();
</script>

<Separator orientation={tick % 2 ? 'vertical' : 'horizontal'} />
