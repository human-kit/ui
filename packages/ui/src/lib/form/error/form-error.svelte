<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { useForm } from '../root/context.js';
	import { OWN_PROPS } from '../root/own-props.js';
	import type { FormErrorProps } from '../types.js';

	/**
	 * Form.Error — the errors that no field shows, such as a wrong password or a server that does not
	 * answer.
	 *
	 * The element is always in the page, because a screen reader speaks only the changes of a live
	 * region that it knows. Thus do not hide it with `display: none` while it is empty.
	 */
	let { element = $bindable(), ...props }: FormErrorProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as FormErrorProps & Record<string | symbol, unknown>;
	const form = useForm('Form.Error');

	class ErrorPart extends ElementPart {
		override get attributes() {
			return { class: own.class, 'data-invalid': form.errors.length > 0 || undefined };
		}
	}
	const part = new ErrorPart(
		own,
		OWN_PROPS,
		{ 'data-form-error': 'true', 'aria-live': 'polite', 'aria-atomic': 'true' },
		(node) => {
			form.errorElement = node;
			writeBindable(own, 'element', node);
		},
		() => content
	);
	const render = browser ? clientError : serverDiv;
</script>

{#snippet content()}
	{#if form.errors.length}
		{#if own.children}{@render own.children(form.errors)}{:else}{form.errors[0]}{/if}
	{/if}
{/snippet}

{#snippet clientError(part: ElementPart)}
	<div data-form-error="true" aria-live="polite" aria-atomic="true">
		{@render syncedContent(part)}
	</div>
{/snippet}

{@render (render as Snippet<[ElementPart]>)(part)}
