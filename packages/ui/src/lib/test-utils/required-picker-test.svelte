<script lang="ts">
	import { DatePicker } from '../datepicker/index.js';
	import { DateRangePicker } from '../daterangepicker/index.js';
	import { TimePicker } from '../timepicker/index.js';

	export type RequiredPickerKind = 'date' | 'date-range' | 'time';

	let {
		kind = 'date',
		required = true,
		disabled = false,
		readonly = false,
		filled = false,
		named = true
	}: {
		kind?: RequiredPickerKind;
		required?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		filled?: boolean;
		named?: boolean;
	} = $props();

	let refused = $state(0);
	let submitted = $state<string[]>([]);
	const shared = $derived({ required, disabled, readonly });
	const name = (value: string) => (named ? value : undefined);
</script>

<!-- The submit button is right under the control: the message of the browser is over it. -->
<form
	oninvalidcapture={() => (refused += 1)}
	onsubmit={(event) => {
		event.preventDefault();
		submitted.push([...new FormData(event.currentTarget).values()].join(' '));
	}}
>
	<div data-testid="control">
		{#if kind === 'date'}
			<DatePicker.Root {...shared} defaultValue={filled ? '2026-03-14' : undefined}>
				<DatePicker.Input name={name('field')} aria-label="Date" />
			</DatePicker.Root>
		{:else if kind === 'date-range'}
			<DateRangePicker.Root
				{...shared}
				defaultValue={filled ? { start: '2026-03-14', end: '2026-03-16' } : undefined}
			>
				<DateRangePicker.Input part="start" name={name('start')} aria-label="Start" />
				<DateRangePicker.Input part="end" name={name('end')} aria-label="End" />
			</DateRangePicker.Root>
		{:else}
			<TimePicker.Root {...shared} hourCycle={24} defaultValue={filled ? '10:30' : undefined}>
				<TimePicker.Input name={name('field')} aria-label="Time" />
			</TimePicker.Root>
		{/if}
	</div>
	<button type="submit" style="display: block; width: 260px; height: 24px">Submit</button>
</form>

<output data-testid="refused">{refused}</output>
<output data-testid="submitted">{submitted.join('|')}</output>
<output data-testid="submit-count">{submitted.length}</output>
