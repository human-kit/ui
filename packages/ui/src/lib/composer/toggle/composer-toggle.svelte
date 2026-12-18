<script lang="ts">
	import ComposerControl from '../internal/composer-control.svelte';
	import { getComposerContext } from '../root/context.svelte.js';
	import type { ComposerToggleProps } from '../types.js';

	let { mark, node, element = $bindable(null), ...rest }: ComposerToggleProps = $props();

	const composer = getComposerContext();
	const name = $derived(mark ?? node);
	const active = $derived(name ? composer.isActive(name) : false);
	const enabled = $derived(name ? composer.can(name) : false);
</script>

<ComposerControl
	{...rest}
	bind:element
	pressed={active}
	{active}
	{enabled}
	onPress={() => {
		if (name) composer.run(name, { announce: true });
	}}
/>
