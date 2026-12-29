<script lang="ts">
	import DatePicker from '../index.js';
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';

	type Props = { locale: string; value?: string | null };

	let { locale, value = $bindable(null) }: Props = $props();
</script>

<LocaleProvider {locale}>
	<DatePicker.Root bind:value aria-label="Date">
		<DatePicker.Input class="date-picker-input" aria-label="Date input">
			{#snippet children(segment)}
				<DatePicker.Segment {segment} />
			{/snippet}
		</DatePicker.Input>
	</DatePicker.Root>
</LocaleProvider>
<output data-testid="value">{value}</output>
