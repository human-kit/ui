<script lang="ts">
	import DatePicker from '../index.js';
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';

	let { required = false, defaultValue }: { required?: boolean; defaultValue?: string } = $props();
	let submitted = $state('');
</script>

<LocaleProvider locale="en-US">
	<form
		onsubmit={(event) => {
			event.preventDefault();
			submitted = String(new FormData(event.currentTarget).get('birth'));
		}}
	>
		<!-- Before the picker: the panel would cover it. -->
		<button type="submit">Submit</button>
		<DatePicker.Root {required} {defaultValue}>
			<DatePicker.Input name="birth" aria-label="Birth date" />
			<DatePicker.Trigger>Open calendar</DatePicker.Trigger>
			<DatePicker.Popover aria-label="Calendar">
				<DatePicker.Calendar>
					<DatePicker.ViewTrigger target="month" />
					<DatePicker.ViewTrigger target="year" />
					<DatePicker.Grid>
						<DatePicker.GridHeader />
						<DatePicker.GridBody />
					</DatePicker.Grid>
					<DatePicker.YearGrid style="height: 160px" />
					<DatePicker.MonthGrid />
				</DatePicker.Calendar>
			</DatePicker.Popover>
		</DatePicker.Root>
	</form>
	<output data-testid="submitted">{submitted}</output>
</LocaleProvider>
