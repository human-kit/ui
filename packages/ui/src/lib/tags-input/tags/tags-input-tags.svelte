<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import TagContextProvider from '../../combobox/tag/tag-context-provider.svelte';
	import { TAGS_INPUT_LABEL, localize } from '../../internal/localized-strings.js';
	import { useTagsInputContext } from '../root/context.svelte.js';

	type TagsInputTagsProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'role'> & {
		/** The snippet for each tag. It gets `{ item: { value, label }, index }`. */
		children: Snippet<[{ item: { value: string; label: string }; index: number }]>;
		/** The CSS class names of the element. */
		class?: string;
		/**
		 * The accessible name of the list. The default is `Tags`, in the language of `LocaleProvider`,
		 * or in English without it.
		 */
		'aria-label'?: string;
		/** A bindable reference to the element. */
		element?: HTMLDivElement | null;
	};

	/**
	 * TagsInput.Tags — the list of the tags. It is not in the page while there is no tag.
	 * A tag that the user removed stays until its exit motion ends.
	 */
	let {
		children: renderTag,
		class: className,
		'aria-label': ariaLabel,
		element = $bindable(),
		...restProps
	}: TagsInputTagsProps = $props();

	const ctx = useTagsInputContext('TagsInput.Tags');
</script>

{#if ctx.shown.length > 0}
	<div
		{...restProps}
		bind:this={element}
		role="list"
		aria-label={ariaLabel ?? localize(ctx.options.locale, TAGS_INPUT_LABEL)}
		class={className}
		data-tags-input-tags="true"
	>
		{#each ctx.shown as item, index (item.id)}
			<TagContextProvider
				id={item.id}
				label={item.value}
				remove={() => ctx.removeItem(item.id)}
				disabled={!ctx.canEdit}
			>
				{@render renderTag({ item: { value: item.value, label: item.value }, index })}
			</TagContextProvider>
		{/each}
	</div>
{/if}
