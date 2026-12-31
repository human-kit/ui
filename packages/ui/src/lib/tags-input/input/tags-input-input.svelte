<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { TypedBeforeHydration } from '../../primitives/typed-before-hydration.svelte.js';
	import { useTagsInputContext, type TagsInputFieldProps } from '../root/context.svelte.js';

	type TagsInputInputProps = Omit<
		HTMLInputAttributes,
		| 'children'
		| 'class'
		| 'id'
		| 'value'
		| 'defaultValue'
		| 'name'
		| 'disabled'
		| 'readonly'
		| 'required'
		| 'aria-invalid'
	> & {
		/** The CSS class names of the element. */
		class?: string;
		/**
		 * A different text field, for example a `ComboBox.Input` for suggestions. Put `props` on it.
		 */
		children?: Snippet<[{ props: TagsInputFieldProps }]>;
		/** A bindable reference to the text field. */
		element?: HTMLInputElement | null;
	};

	/**
	 * TagsInput.Input — the text field for a new tag.
	 */
	let {
		class: className,
		children,
		element = $bindable(),
		...restProps
	}: TagsInputInputProps = $props();

	const ctx = useTagsInputContext('TagsInput.Input');
	const { options } = ctx;
	let inputRef = $state<HTMLInputElement | null>(null);
	const typed = new TypedBeforeHydration(() => inputRef);
	// With the props, thus the input of a different component takes it too.
	const follow = createAttachmentKey();
	const isInvalid = $derived(options.invalid || ctx.rejection !== null);
	const focused = $derived(ctx.fieldFocused && !ctx.active && !options.disabled);

	const ownProps = $derived({
		type: 'text',
		autocomplete: 'off',
		enterkeyhint: 'enter',
		...restProps,
		[follow]: ctx.followField,
		class: className,
		id: options.inputId,
		disabled: options.disabled,
		readonly: options.readonly,
		// The browser asks for a tag only while there is none.
		required: options.required && options.tags.length === 0,
		'aria-invalid': isInvalid ? 'true' : undefined,
		// Only when it has a value: a `ComboBox.Input` has its own.
		...(ctx.active && { 'aria-activedescendant': ctx.active.id }),
		'data-tags-input-input': 'true'
	} as TagsInputFieldProps);
	// With the name and the description of the `Field` around the root.
	const fieldProps = $derived(options.field?.named(ownProps) ?? ownProps);

	$effect(() => {
		// The root finds the field after this: its element does not exist yet.
		ctx.hasField = true;
		return () => (ctx.hasField = false);
	});
</script>

{#if children}
	{@render children({ props: fieldProps })}
{:else}
	<input
		{...fieldProps}
		bind:this={() => inputRef, (node) => (inputRef = element = node)}
		bind:value={() => typed.read(ctx.text), typed.adopt}
		aria-required={options.required || undefined}
		aria-readonly={options.readonly || undefined}
		data-empty={ctx.text === '' || undefined}
		data-disabled={options.disabled || undefined}
		data-readonly={options.readonly || undefined}
		data-required={options.required || undefined}
		data-invalid={isInvalid || undefined}
		data-focused={focused || undefined}
		data-focus-visible={(focused && ctx.fieldFocusVisible) || undefined}
	/>
{/if}
