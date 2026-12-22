<script lang="ts">
	import Label from '../../label/label.svelte';
	import { writeBindable } from '../../primitives/bindable.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { useField } from '../root/context.js';
	import { fieldAttributes } from '../root/field-part.js';
	import { focusFieldControl } from '../root/focus-control.js';
	import type { FieldLabelProps } from '../types.js';

	/**
	 * Field.Label — the name of the control. A press on it moves the focus to the control.
	 *
	 * A native control takes the name from `for`. A group or a button, such as the trigger of a
	 * select, takes it from `aria-labelledby`.
	 */
	let {
		element = $bindable(),
		children,
		class: className,
		onclick,
		...props
	}: FieldLabelProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const field = useField('Field.Label');
	registerAtSetup(
		() => field.addPart('label'),
		() => field
	);

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLLabelElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		// The browser does nothing for a group, and it presses a button: a label must not open a
		// select or change a switch that shows its own state.
		const control = event.currentTarget.control;
		if (control && control.localName !== 'button') return;
		event.preventDefault();
		if (field.element && !field.disabled) focusFieldControl(field.element, field.controlId);
	}
</script>

<Label
	{...props}
	{...fieldAttributes(field)}
	id={field.labelId}
	for={field.controlId}
	class={className}
	data-field-label="true"
	onclick={handleClick}
	bind:element={() => null, (node) => void writeBindable(own, 'element', node)}
>
	{@render children?.()}
</Label>
