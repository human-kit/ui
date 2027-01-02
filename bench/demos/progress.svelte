<script>
	import { Progress } from '@human-kit/ui/progress';

	let { tick = 0 } = $props();
</script>

<Progress.Root value={31 + (tick % 10)}>
	<Progress.Label>Export data</Progress.Label>
	<Progress.Value />
	<Progress.Track>
		<Progress.Indicator />
	</Progress.Track>
</Progress.Root>
