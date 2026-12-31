<script lang="ts">
	import type { Component } from 'svelte';
	import LocaleProvider from './lib/locale-provider/locale-provider.svelte';

	// A chart demo of the docs, in the locale that the docs give to their demos. It is not in
	// `lib`: the sweep of `*-test.svelte` there runs in node, which cannot load what a demo imports.
	let { name }: { name: string } = $props();

	const demos = import.meta.glob<Component>('../../../docs/src/content/chart*/demos/*.svelte', {
		eager: true,
		import: 'default'
	});
	const Demo = $derived(demos[`../../../docs/src/content/${name}`]);
</script>

<LocaleProvider locale="en-US">
	<Demo />
</LocaleProvider>
