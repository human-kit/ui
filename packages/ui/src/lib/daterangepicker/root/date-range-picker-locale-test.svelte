<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import DateRangePicker from '../index.js';

	type Props = { locale?: string };

	let { locale = 'es-CO' }: Props = $props();
</script>

<LocaleProvider {locale}>
	<DateRangePicker.Root defaultValue={null}>
		<DateRangePicker.Input part="start" aria-label="Start date">
			{#snippet children(segment)}
				<DateRangePicker.Segment part="start" {segment} />
			{/snippet}
		</DateRangePicker.Input>
		<DateRangePicker.Input part="end" aria-label="End date">
			{#snippet children(segment)}
				<DateRangePicker.Segment part="end" {segment} />
			{/snippet}
		</DateRangePicker.Input>
	</DateRangePicker.Root>
</LocaleProvider>
