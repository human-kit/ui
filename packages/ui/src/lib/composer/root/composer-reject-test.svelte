<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import ComposerTest from './composer-test.svelte';
	import type { ComponentProps } from 'svelte';

	let { locale, ...rest }: ComponentProps<typeof ComposerTest> & { locale: string } = $props();
</script>

<LocaleProvider {locale}>
	<ComposerTest {...rest} />
</LocaleProvider>
