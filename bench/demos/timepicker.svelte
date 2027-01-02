<script>
	import { TimePicker } from '@human-kit/ui/timepicker';

	let { tick = 0 } = $props();
	const uid = $props.id();
	const value = $derived(`14:${30 + (tick % 10)}`);
</script>

<TimePicker.Root {value}>
	<span id="{uid}-label">Time</span>
	<TimePicker.Input aria-labelledby="{uid}-label">
		{#snippet children(segment)}
			<TimePicker.Segment {segment} />
		{/snippet}
	</TimePicker.Input>
</TimePicker.Root>
