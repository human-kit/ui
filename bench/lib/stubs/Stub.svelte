<!-- The stub of a component: it renders its children and nothing else. Snippet children get
	the inert value, so that `{#snippet children({ checked })}` still renders. -->
<script>
	import { inert } from './inert.js';
	let { children } = $props();
</script>

{@render children?.(inert)}
