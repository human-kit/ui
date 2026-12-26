<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import DatePicker from '../index.js';
	import DateRangePicker from '../../daterangepicker/index.js';
	import TimePicker from '../../timepicker/index.js';

	type Props = { locale?: string; label?: string };
	let { locale = 'en-US', label }: Props = $props();
</script>

<LocaleProvider {locale}>
	<DatePicker.Root>
		<DatePicker.Trigger data-testid="date" aria-label={label}
			><svg aria-hidden="true" /></DatePicker.Trigger
		>
	</DatePicker.Root>
	<DateRangePicker.Root>
		<DateRangePicker.Trigger data-testid="range" aria-label={label}
			><svg aria-hidden="true" /></DateRangePicker.Trigger
		>
	</DateRangePicker.Root>
	<TimePicker.Root>
		<TimePicker.Trigger data-testid="time" aria-label={label}
			><svg aria-hidden="true" /></TimePicker.Trigger
		>
	</TimePicker.Root>
</LocaleProvider>
