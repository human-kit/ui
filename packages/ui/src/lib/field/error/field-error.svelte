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
	import type { FieldErrorProps } from '../types.js';

	/**
	 * Field.Error — what is wrong with the value.
	 *
	 * The element is always in the page, because a screen reader speaks only the changes of a live
	 * region that it knows. Thus do not hide it with `display: none` while it is empty.
	 */
	let { element = $bindable(), ...props }: FieldErrorProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as FieldErrorProps & Record<string | symbol, unknown>;
	const field = useField('Field.Error');
	registerAtSetup(
		() => field.addPart('error'),
		() => field
	);

	const part = new FieldPart(
		own,
		field,
		{ 'data-field-error': 'true', 'aria-atomic': 'true' },
		(node) => writeBindable(own, 'element', node),
		() => ({
			id: field.errorId,
			'aria-live': field.form?.silences(field) ? 'off' : 'polite'
		}),
		() => content
	);
	const render = browser ? clientError : serverDiv;
</script>

{#snippet content()}
	{#if field.errors.length}
		{#if own.children}{@render own.children(field.errors)}{:else}{field.errors[0]}{/if}
	{/if}
{/snippet}

{#snippet clientError(part: ElementPart)}
	<div data-field-error="true" aria-atomic="true">{@render syncedContent(part)}</div>
{/snippet}

{@render (render as Snippet<[ElementPart]>)(part)}
