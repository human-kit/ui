<script lang="ts">
	import LocaleProvider from '../../locale-provider/index.js';
	import * as Clock from '../index.parts.js';

	let { locale }: { locale: string } = $props();
</script>

<LocaleProvider {locale}>
	<Clock.Root defaultValue="14:30" hourCycle={12} class="flex gap-2" />
</LocaleProvider>
