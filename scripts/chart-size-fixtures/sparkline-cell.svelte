<script lang="ts">
	import { sparklineCell } from '../../packages/ui/src/lib/chart/sparkline/index.js';

	let { data }: { data: number[] } = $props();

	const draw = sparklineCell();
</script>

<div {@attach (element) => draw(element, { value: data }).destroy}></div>
