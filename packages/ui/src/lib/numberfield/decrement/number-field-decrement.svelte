<script lang="ts" module>
	import { stepperClient, stepperServer } from '../internal/stepper-button.svelte';
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { StepperPart } from '../internal/stepper-part.svelte.js';
	import { useNumberFieldContext } from '../root/context.js';

	type NumberFieldDecrementProps = HTMLButtonAttributes & {
		class?: string;
		children?: Snippet;
	};

	let { children, ...restProps }: NumberFieldDecrementProps = $props();

	const generatedId = $props.id();

	// svelte-ignore state_referenced_locally
	const stepper = new StepperPart(
		useNumberFieldContext(),
		-1,
		restProps,
		generatedId,
		() => children ?? sign
	);
	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? stepperClient : stepperServer;
</script>

{#snippet sign()}-{/snippet}

{@render render(stepper)}
