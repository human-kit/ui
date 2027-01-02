<script lang="ts">
	import { DateRangePicker } from '../daterangepicker/index.js';
	import { LocaleProvider } from '../locale-provider/index.js';
</script>

<LocaleProvider locale="en-US">
	<div style="padding-left: 60px; font: 14px sans-serif">
		<DateRangePicker.Root closeOnSelect={false}>
			<div style="display: flex; gap: 4px; align-items: center">
				<DateRangePicker.Input part="start" aria-label="Start" style="display: flex" />
				<DateRangePicker.Input part="end" aria-label="End" style="display: flex" />
				<DateRangePicker.Trigger>Calendar</DateRangePicker.Trigger>
			</div>
			<DateRangePicker.Popover placement="bottom-end">
				<DateRangePicker.Calendar>
					<DateRangePicker.Grid>
						<DateRangePicker.GridBody>
							{#snippet children(date)}<DateRangePicker.BodyCell {date} />{/snippet}
						</DateRangePicker.GridBody>
					</DateRangePicker.Grid>
				</DateRangePicker.Calendar>
			</DateRangePicker.Popover>
		</DateRangePicker.Root>
	</div>
</LocaleProvider>
