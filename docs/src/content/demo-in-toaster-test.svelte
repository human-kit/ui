<script lang="ts">
	import type { Component } from 'svelte';
	import Toaster from './toast/demos/toaster.svelte';

	// The Toast demos read the provider that the page puts around them.
	let { Demo }: { Demo: Component } = $props();
</script>

<Toaster>
	<Demo />
</Toaster>
