<script lang="ts">
	import type { Component } from 'svelte';

	/** A component of a consumer around a part: it forwards the element, which can be unset. */
	type Props = { part: Component<Record<string, unknown>, object, 'element'> } & {
		element?: HTMLElement | null;
		[name: string]: unknown;
	};

	let { part: Part, element = $bindable(), ...props }: Props = $props();
</script>

<Part {...props} bind:element />
