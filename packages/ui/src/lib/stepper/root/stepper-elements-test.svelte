<script lang="ts">
	import type { Component } from 'svelte';
	import { Stepper } from '../index.js';
	import Wrapper from './stepper-part-wrapper.svelte';

	type Elements = Record<string, HTMLElement | null | undefined>;

	let { elements = $bindable() }: { elements: Elements } = $props();

	const part = (component: unknown) =>
		component as Component<Record<string, unknown>, object, 'element'>;
</script>

<Wrapper part={part(Stepper.Root)} data-testid="root" bind:element={elements.root}>
	<Wrapper part={part(Stepper.List)} data-testid="list" bind:element={elements.list}>
		<Wrapper part={part(Stepper.Item)} value="one" data-testid="item" bind:element={elements.item}>
			<Wrapper part={part(Stepper.Trigger)} data-testid="trigger" bind:element={elements.trigger}>
				One
			</Wrapper>
		</Wrapper>
	</Wrapper>
	<Wrapper
		part={part(Stepper.Content)}
		value="one"
		data-testid="content"
		bind:element={elements.content}
	>
		Text
	</Wrapper>
</Wrapper>
