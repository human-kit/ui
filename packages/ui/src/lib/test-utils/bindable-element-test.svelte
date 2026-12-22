<script lang="ts">
	import type { Component } from 'svelte';
	import { Collapsible } from '../collapsible/index.js';
	import { Dialog } from '../dialog/index.js';
	import Wrapper from './bindable-element-wrapper.svelte';

	type Elements = Record<string, HTMLElement | null | undefined>;

	let { elements = $bindable() }: { elements: Elements } = $props();

	const part = (component: unknown) =>
		component as Component<Record<string, unknown>, object, 'element'>;
</script>

<Wrapper part={part(Collapsible.Root)} open data-testid="root" bind:element={elements.root}>
	<Wrapper part={part(Collapsible.Trigger)} data-testid="trigger" bind:element={elements.trigger}>
		Details
	</Wrapper>
	<Wrapper part={part(Collapsible.Panel)} data-testid="panel" bind:element={elements.panel}>
		Text
	</Wrapper>
</Wrapper>

<Dialog.Root bind:triggerRef={elements.dialog}>
	<Dialog.Trigger data-testid="dialog">Open</Dialog.Trigger>
</Dialog.Root>
