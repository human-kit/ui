<script lang="ts">
	import { BROWSER } from 'esm-env';
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { StepperPart } from '../internal/stepper-part.svelte.js';
	import { useNumberFieldContext } from '../root/context.js';

	type NumberFieldDecrementProps = HTMLButtonAttributes & {
		class?: string;
		children?: Snippet;
	};

	let { children, class: className, ...restProps }: NumberFieldDecrementProps = $props();

	const generatedId = $props.id();

	// The client renders the button without a spread, a binding or a block for the children (see
	// `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const stepper = new StepperPart(
		useNumberFieldContext(),
		-1,
		restProps,
		generatedId,
		() => children ?? sign
	);
	const field = stepper.field;
	// The template reads `sync` as a property (`sync ?? value`), not through `synced(value)`: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = BROWSER ? stepperClient : stepperServer;
</script>

{#snippet sign()}-{/snippet}

{#snippet stepperClient()}
	<button
		id={stepper.sync ?? stepper.id}
		type="button"
		tabindex={-1}
		aria-label={stepper.ariaLabel}
		aria-controls={field.inputId}
		disabled={stepper.isStepDisabled}
		class={className}
		data-number-field-decrement="true"
		data-disabled={stepper.isStepDisabled || undefined}
		data-readonly={field.isReadOnly || undefined}
		data-invalid={field.isInvalid || undefined}
		data-scrubbing={field.scrubbing || undefined}
		data-button-root="true"
		data-hovered={stepper.hovered || undefined}
		data-pressed={stepper.pressed || undefined}
		data-focused={stepper.focused || undefined}
		data-focus-visible={stepper.focusVisible || undefined}
		onclick={stepper.handleEvent}
		onkeydown={stepper.handleEvent}
		onkeyup={stepper.handleEvent}
		onpointerdown={stepper.handleEvent}
		onpointerup={stepper.handleEvent}
		onpointerover={stepper.handleEvent}
		onpointerout={stepper.handleEvent}
		onmousedown={stepper.handleEvent}
		onmouseup={stepper.handleEvent}
		onfocusin={stepper.handleEvent}
		onfocusout={stepper.handleEvent}>{@render hostContent(stepper)}</button
	>
{/snippet}

{#snippet stepperServer()}
	<button
		{...restProps}
		id={stepper.id}
		type="button"
		tabindex={-1}
		aria-label={stepper.ariaLabel}
		aria-controls={field.inputId}
		disabled={stepper.isStepDisabled}
		class={className}
		data-number-field-decrement="true"
		data-disabled={stepper.isStepDisabled || undefined}
		data-readonly={field.isReadOnly || undefined}
		data-invalid={field.isInvalid || undefined}
		data-scrubbing={field.scrubbing || undefined}
		data-button-root="true"
	>
		{@render (children ?? sign)()}
	</button>
{/snippet}

{@render render()}
