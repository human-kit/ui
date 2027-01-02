<script lang="ts">
	import { DatePicker } from '../datepicker/index.js';
	import { DateRangePicker } from '../daterangepicker/index.js';
	import { TimePicker } from '../timepicker/index.js';

	type Props = { picker: 'date' | 'range' | 'time'; onblur?: () => void };

	let { picker, onblur }: Props = $props();
</script>

{#if picker === 'date'}
	<DatePicker.Root>
		<DatePicker.Input aria-label="Date" {onblur} />
	</DatePicker.Root>
{:else if picker === 'range'}
	<DateRangePicker.Root>
		<DateRangePicker.Input part="start" aria-label="Start" {onblur} />
	</DateRangePicker.Root>
{:else}
	<TimePicker.Root>
		<TimePicker.Input aria-label="Time" />
	</TimePicker.Root>
{/if}
