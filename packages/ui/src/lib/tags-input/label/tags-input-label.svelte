<script lang="ts">
	import type { HTMLLabelAttributes } from 'svelte/elements';
	import { useTagsInputContext } from '../root/context.svelte.js';

	type TagsInputLabelProps = Omit<HTMLLabelAttributes, 'class' | 'for'> & {
		/** The CSS class names of the element. */
		class?: string;
	};

	/**
	 * TagsInput.Label — the accessible name of the text field.
	 */
	let { children, class: className, ...restProps }: TagsInputLabelProps = $props();

	const { options } = useTagsInputContext('TagsInput.Label');
</script>

<label
	{...restProps}
	for={options.inputId}
	class={className}
	data-tags-input-label="true"
	data-disabled={options.disabled || undefined}
>
	{@render children?.()}
</label>
