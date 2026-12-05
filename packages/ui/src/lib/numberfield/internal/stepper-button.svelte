<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import type { StepperPart } from './stepper-part.svelte.js';

	export { stepperClient, stepperServer };
</script>

<!-- The button of `NumberField.Increment` and `NumberField.Decrement`, one template for the two.
     The client renders it without a spread, a binding or a block for the children (see
     `ElementPart`); the server renders a spread. -->
{#snippet stepperClient(stepper: StepperPart)}
	<button
		id={stepper.sync ?? stepper.id}
		type="button"
		tabindex={-1}
		aria-label={stepper.ariaLabel}
		aria-controls={stepper.field.inputId}
		disabled={stepper.isStepDisabled}
		class={stepper.props.class as string | undefined}
		data-number-field-increment={stepper.direction === 1 || undefined}
		data-number-field-decrement={stepper.direction === -1 || undefined}
		data-disabled={stepper.isStepDisabled || undefined}
		data-readonly={stepper.field.isReadOnly || undefined}
		data-invalid={stepper.field.isInvalid || undefined}
		data-scrubbing={stepper.field.scrubbing || undefined}
		data-button-root="true"
		data-hovered={stepper.hovered || undefined}
		data-pressed={stepper.pressed || undefined}
		data-focused={stepper.focused || undefined}
		data-focus-visible={stepper.focusVisible || undefined}
		onclick={stepper.handleEvent}
		onpointerdown={stepper.handleEvent}
		onpointerover={stepper.handleEvent}
		onpointerout={stepper.handleEvent}
		onmousedown={stepper.handleEvent}
		onfocusin={stepper.handleEvent}
		onfocusout={stepper.handleEvent}>{@render hostContent(stepper)}</button
	>
{/snippet}

{#snippet stepperServer(stepper: StepperPart)}
	<button
		{...serverRest(stepper.props as Record<string, unknown>, stepper.own)}
		id={stepper.id}
		type="button"
		tabindex={-1}
		aria-label={stepper.ariaLabel}
		aria-controls={stepper.field.inputId}
		disabled={stepper.isStepDisabled}
		class={stepper.props.class as string | undefined}
		data-number-field-increment={stepper.direction === 1 || undefined}
		data-number-field-decrement={stepper.direction === -1 || undefined}
		data-disabled={stepper.isStepDisabled || undefined}
		data-readonly={stepper.field.isReadOnly || undefined}
		data-invalid={stepper.field.isInvalid || undefined}
		data-scrubbing={stepper.field.scrubbing || undefined}
		data-button-root="true"
	>
		{@render (stepper.content as Snippet | undefined)?.()}
	</button>
{/snippet}
