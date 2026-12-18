<!-- The item type is free: an `any` default lets a snippet read the fields of its item. -->
<!-- eslint-disable-next-line @typescript-eslint/no-explicit-any -->
<script lang="ts" generics="T = any">
	import type { ComponentProps, Snippet } from 'svelte';
	import { ListBoxRoot as ListBox } from '../../listbox/index.js';
	import { useMentionContext } from '../root/context.js';

	/**
	 * Mention.List - the listbox of the suggestions. It makes one row for each item of the current
	 * trigger: the `children` snippet gets the item. The field keeps the DOM focus and points at
	 * the active option with `aria-activedescendant`.
	 */
	type MentionListProps = Omit<
		ComponentProps<typeof ListBox>,
		| 'context'
		| 'element'
		| 'disableFocusHandling'
		| 'id'
		| 'items'
		| 'children'
		| 'emptyPlaceholder'
		| 'virtualizer'
		| 'value'
		| 'defaultValue'
		| 'controlledValue'
		| 'selectionMode'
		| 'selectionBehavior'
		| 'onChange'
		| 'getItemKey'
		| 'getItemText'
		| 'typeahead'
		| 'loop'
		| 'header'
		| 'closeOnSelect'
		| 'disabledKeys'
		| 'aria-label'
	> & {
		/** Makes the row of one item. Put a `Mention.Item` with the item in it. */
		children?: Snippet<[T]>;
		/**
		 * The accessible name of the listbox.
		 * @default 'Suggestions'
		 */
		'aria-label'?: string;
	};

	let {
		children,
		'aria-label': ariaLabel = 'Suggestions',
		...restProps
	}: MentionListProps = $props();

	const ctx = useMentionContext('Mention.List');
	const controller = ctx.controller;

	// The listbox selection is not used: a pick inserts a token, it does not select a row.
	const noSelection: string[] = [];
</script>

{#snippet blankPlaceholder()}{/snippet}

<ListBox
	{...restProps}
	id={controller.listboxId}
	items={controller.items as unknown as object[]}
	getItemKey={(item: object) => controller.keyOf(item)}
	value={noSelection}
	controlledValue={true}
	emptyPlaceholder={blankPlaceholder as unknown as string}
	aria-label={ariaLabel}
	aria-busy={controller.status === 'loading' ? 'true' : undefined}
	data-mention-list=""
	disableFocusHandling={true}
	typeahead={false}
	children={children as Snippet<[object]> | undefined}
/>
