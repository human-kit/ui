<script lang="ts">
	import type { Component } from 'svelte';
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';

	// A chart demo of the docs, by its path, in the locale that the docs give to their demos.
	let { name }: { name: string } = $props();

	const demos = import.meta.glob<Component>(
		'../../../../../../docs/src/content/chart*/demos/*.svelte',
		{ eager: true, import: 'default' }
	);
	const Demo = $derived(demos[name]);
</script>

<LocaleProvider locale="en-US">
	<Demo />
</LocaleProvider>
