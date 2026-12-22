<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { useTagsInputContext } from '../root/context.svelte.js';

	type TagsInputControlProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
		/** The tags, the text field and the clear button. */
		children?: Snippet;
		/** The CSS class names of the element. */
		class?: string;
		/** A bindable reference to the element. */
		element?: HTMLDivElement | null;
	};

	/**
	 * TagsInput.Control — the box that looks like the field. A press on its empty space goes to the
	 * text field.
	 */
	let {
		children,
		class: className,
		element = $bindable<HTMLDivElement | null>(null),
		onmousedown,
		...restProps
	}: TagsInputControlProps = $props();

	const ctx = useTagsInputContext('TagsInput.Control');
	const { options } = ctx;

	function handleMouseDown(event: MouseEvent) {
		const target = event.target as Element;
		if (event.button !== 0 || target.closest('input, button, a, [data-tags-input-tag]')) return;
		// The press would take the focus away from the text field.
		event.preventDefault();
		ctx.focusField();
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	{...restProps}
	bind:this={element}
	class={className}
	data-tags-input-control="true"
	data-empty={ctx.isEmpty || undefined}
	data-disabled={options.disabled || undefined}
	data-readonly={options.readonly || undefined}
	data-invalid={options.invalid || ctx.rejection !== null || undefined}
	data-focus-within={(ctx.focusWithin && !options.disabled) || undefined}
	data-focus-visible={(ctx.fieldFocused && ctx.fieldFocusVisible && !options.disabled) || undefined}
	onmousedown={composeEventHandlers(handleMouseDown, onmousedown ?? undefined)}
>
	{@render children?.()}
</div>
