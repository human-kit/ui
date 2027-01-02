<script>
	import { Link } from '@human-kit/ui/link';

	let { tick = 0 } = $props();
</script>

<Link.Root href="#section-{tick}" current={tick % 2 === 1}>Section {tick}</Link.Root>
