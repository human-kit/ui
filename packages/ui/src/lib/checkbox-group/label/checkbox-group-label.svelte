<script lang="ts">
	import { untrack } from 'svelte';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import type { CheckboxGroupLabelProps } from '../types.js';
	import { getCheckboxGroupContext } from '../root/context.svelte.js';

	/**
	 * CheckboxGroup.Label — the accessible name of the group.
	 *
	 * It registers its id with the root, which gives it to the group element as
	 * `aria-labelledby`. A bare heading beside the group leaves the group unnamed: a
	 * `role="group"` takes its name from `aria-labelledby` or `aria-label`, never from the text
	 * near it. It renders a `<span>` and not a `<label>`, because a `<label>` names one control.
	 */
	let {
		children,
		class: className = '',
		id: idProp,
		...restProps
	}: CheckboxGroupLabelProps = $props();

	const checkboxGroup = getCheckboxGroupContext();

	if (!checkboxGroup) {
		throw new Error('CheckboxGroup.Label must be used within CheckboxGroup.Root.');
	}

	const group = checkboxGroup;
	const generatedId = $props.id();
	// The first label takes the id that the server gave to the group (see `CheckboxGroup.Root`).
	const defaultId = untrack(() =>
		group.id && !group.labelledBy ? `${group.id}-label` : generatedId
	);
	const id = $derived(idProp ?? defaultId);

	// Registered at setup: a second label then sees that the first one took the id.
	registerAtSetup(
		(key) => group.registerLabel(key),
		() => id
	);
</script>

<span {...restProps} {id} class={className} data-checkbox-group-label="true">
	{@render children?.()}
</span>
