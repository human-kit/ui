<script lang="ts">
	import TimePicker from '../index.js';

	type Props = {
		minValue?: string;
		maxValue?: string;
		externalValue?: string;
		initialValue?: string;
	};

	let { minValue, maxValue, externalValue = '23:45', initialValue = '14:30' }: Props = $props();

	// svelte-ignore state_referenced_locally
	let value = $state<string | null | undefined>(initialValue);
	let open = $state(false);
	let changes = $state(0);
</script>

<TimePicker.Root
	bind:value
	bind:open
	hourCycle={24}
	{minValue}
	{maxValue}
	onChange={() => (changes += 1)}
>
	<TimePicker.Input aria-label="Time input">
		{#snippet children(segment)}
			<TimePicker.Segment {segment} />
		{/snippet}
	</TimePicker.Input>
	<TimePicker.Trigger>Open time picker</TimePicker.Trigger>
	<TimePicker.Popover>
		<TimePicker.Clock />
	</TimePicker.Popover>
</TimePicker.Root>

<p data-testid="bind-value">{value}</p>
<p data-testid="bind-open">{String(open)}</p>
<p data-testid="bind-changes">{changes}</p>
<button type="button" data-testid="clear-undefined" onclick={() => (value = undefined)}
	>Clear undefined</button
>
<button type="button" data-testid="clear-null" onclick={() => (value = null)}>Clear null</button>
<button type="button" data-testid="set-external" onclick={() => (value = externalValue)}
	>Set external</button
>
