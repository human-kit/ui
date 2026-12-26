<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { ElementPart } from '../../primitives/element-part.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { useField } from '../root/context.js';
	import { FieldPart } from '../root/field-part.js';
	import type { FieldDescriptionProps } from '../types.js';

	/**
	 * Field.Description — a hint for the control. A screen reader reads it after the name.
	 *
	 * The error takes its place, thus the field does not become taller. Give `persistent` to a hint
	 * that the user needs to correct the value, such as a format.
	 */
	let { element = $bindable(), ...props }: FieldDescriptionProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as FieldDescriptionProps & Record<string | symbol, unknown>;
	const field = useField('Field.Description');
	registerAtSetup(
		(persistent) => field.addPart('description', persistent),
		() => !!own.persistent
	);

	const part = new FieldPart(
		own,
		field,
		{ 'data-field-description': 'true' },
		(node) => writeBindable(own, 'element', node),
		() => ({
			id: field.descriptionId,
			hidden: (field.showsError && !own.persistent) || undefined
		})
	);
	const render = browser ? clientDescription : serverDiv;
</script>

{#snippet clientDescription(part: ElementPart)}
	<div data-field-description="true">{@render syncedContent(part)}</div>
{/snippet}

{@render (render as Snippet<[ElementPart]>)(part)}
