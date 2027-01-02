<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import TimePicker from '../index.js';

	type Props = { locale: string };

	let { locale }: Props = $props();
</script>

<LocaleProvider {locale}>
	<TimePicker.Root defaultOpen>
		<TimePicker.Input aria-label="Time" />
		<TimePicker.Trigger>Open</TimePicker.Trigger>
		<TimePicker.Popover><TimePicker.Clock /></TimePicker.Popover>
	</TimePicker.Root>
</LocaleProvider>
