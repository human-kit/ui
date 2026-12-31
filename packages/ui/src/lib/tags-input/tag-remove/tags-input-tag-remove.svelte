<script lang="ts">
	import { getContext, type ComponentProps } from 'svelte';
	import ComboBoxTagRemove from '../../combobox/tag-remove/combobox-tag-remove.svelte';
	import { TAG_CONTEXT_KEY, type TagContext } from '../../combobox/tag/combobox-tag.svelte';
	import { TAGS_INPUT_REMOVE, localize } from '../../internal/localized-strings.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { useTagsInputContext } from '../root/context.svelte.js';

	type TagsInputTagRemoveProps = Omit<ComponentProps<typeof ComboBoxTagRemove>, 'aria-label'> & {
		/** The accessible name of the button. The default is `Remove` and the text of the tag. */
		'aria-label'?: string;
	};

	/**
	 * TagsInput.TagRemove — the button that removes its tag. It is not in the page while the user
	 * cannot change the tags.
	 *
	 * On a phone, keep its touch area off the middle of the tag, or a tap on a short tag removes it.
	 * Give the text of the tag a minimum width.
	 */
	let { 'aria-label': ariaLabel, onmousedown, ...restProps }: TagsInputTagRemoveProps = $props();

	const { options } = useTagsInputContext('TagsInput.TagRemove');
	const tag = getContext<TagContext | undefined>(TAG_CONTEXT_KEY);

	// The focus stays in the text field, thus the keyboard of a phone stays open.
	const handleMouseDown = composeEventHandlers(
		(event: MouseEvent) => event.preventDefault(),
		(event: MouseEvent) => (onmousedown as ((event: MouseEvent) => void) | undefined)?.(event)
	);
</script>

<ComboBoxTagRemove
	{...restProps}
	aria-label={ariaLabel ??
		localize(options.locale, TAGS_INPUT_REMOVE, { tag: tag ? tag.label : '' })}
	data-tags-input-tag-remove="true"
	onmousedown={handleMouseDown}
/>
