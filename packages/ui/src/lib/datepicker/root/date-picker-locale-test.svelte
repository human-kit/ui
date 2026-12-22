<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import DatePicker from '../index.js';

	type Props = { locale?: string; defaultValue?: string | null };

	let { locale = 'es-CO', defaultValue = null }: Props = $props();
</script>

<LocaleProvider {locale}>
	<DatePicker.Root {defaultValue}>
		<DatePicker.Input aria-label="Date input">
			{#snippet children(segment)}
				<DatePicker.Segment {segment} />
			{/snippet}
		</DatePicker.Input>
	</DatePicker.Root>
</LocaleProvider>
