<script lang="ts">
	import { LocaleProvider } from '@human-kit/ui';
	import type { Component } from 'svelte';
	import Toaster from './toast/demos/toaster.svelte';

	let { Demo }: { Demo: Component } = $props();
</script>

<!-- As the docs: a locale, or the server and the browser can use two, and the provider that the
     Toast demos read. -->
<LocaleProvider locale="en-US">
	<Toaster>
		<Demo />
	</Toaster>
</LocaleProvider>
