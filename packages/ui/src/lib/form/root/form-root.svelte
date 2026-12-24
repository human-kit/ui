<script lang="ts" generics="Output = Record<string, unknown>">
	import type { Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { storeReader } from '../../internal/store-reader.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { FormRootProps } from '../types.js';
	import { setFormContext } from './context.js';
	import { FormState } from './form-state.svelte.js';
	import { OWN_PROPS } from './own-props.js';

	/**
	 * Form.Root — a native form that validates its fields and shows their errors.
	 *
	 * Without JavaScript it is a plain form: the browser validates it and sends it. With JavaScript,
	 * a submit with an error does not reach the `submit` handlers, the same as with the validation of
	 * the browser, and the focus goes to the first field with an error.
	 */
	let { element = $bindable(), context = $bindable(), ...props }: FormRootProps<Output> = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as FormRootProps<Output> & Record<string | symbol, unknown>;
	const form = new FormState(
		own as FormRootProps<unknown>,
		storeReader(getLocaleContext()?.locale)
	);
	setFormContext(form);
	writeBindable(own, 'context', form);

	class FormPart extends ElementPart {
		override get attributes() {
			return {
				class: own.class,
				'data-submitting': form.submitting || undefined,
				'data-validating': form.validating || undefined,
				'data-submitted': form.submitted || undefined
			};
		}
	}
	// A derived, thus the same object again does not bring back the errors that the user corrected.
	const errors = $derived(own.errors);
	const enhance = $derived(own.enhance);
	const part = new FormPart(
		own,
		OWN_PROPS,
		{ 'data-form-root': 'true' },
		(node) => writeBindable(own, 'element', node),
		() => content
	);

	// The first effect of the two: the listener of the form comes before the one of `enhance`.
	$effect(() => form.connect(part.element as HTMLFormElement));
	$effect(() => form.syncErrors(errors));
	$effect(() => {
		if (enhance) return form.enhance(part.element as HTMLFormElement, enhance);
	});

	const render = browser ? clientForm : serverForm;
</script>

{#snippet content()}
	{@render own.children?.(form)}
{/snippet}

{#snippet clientForm(part: ElementPart)}
	<form data-form-root="true">{@render syncedContent(part)}</form>
{/snippet}

{#snippet serverForm(part: ElementPart)}
	<form {...serverRest(own, OWN_PROPS)} {...part.attributes} data-form-root="true">
		{@render (content as Snippet)()}
	</form>
{/snippet}

{@render (render as Snippet<[ElementPart]>)(part)}
