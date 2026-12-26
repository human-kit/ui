<script lang="ts">
	import { takeField } from '../../primitives/field-context.js';
	import type { FieldControlProps, FieldControlAttributes } from '../types.js';

	/**
	 * Field.Control — a native control, or one of another library, in a field.
	 *
	 * It renders no element. The controls of this library do not need it.
	 */
	const props: FieldControlProps = $props();

	const control = takeField();
	if (!control) throw new Error('[Field.Control] must be used in a Field.Root.');
	// svelte-ignore state_referenced_locally
	if ('value' in props) control.track(() => props.value);

	const attributes: FieldControlAttributes = $derived({
		id: control.id,
		name: control.name,
		disabled: control.disabled || undefined,
		required: control.required || undefined,
		'aria-labelledby': control.labelledBy,
		'aria-describedby': control.describedBy,
		'aria-invalid': control.invalid ? 'true' : undefined
	});
</script>

{@render props.children(attributes)}
