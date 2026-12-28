<script lang="ts">
	import { Sparkline } from '../../packages/ui/src/lib/chart/sparkline/index.js';

	let { data }: { data: { x: string; y: number }[] } = $props();
</script>

<Sparkline values={data} x="x" y="y" />
