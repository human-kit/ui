<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { getMenuItemCheckedContext } from '../item/checked-context.js';

	/**
	 * Menu.ItemIndicator - The mark of a checked Menu.CheckboxItem or Menu.RadioItem. It is in the
	 * DOM only while its item is checked, unless `forceMount` keeps it.
	 */
	type MenuItemIndicatorProps = {
		/** The content while the item is checked. The default is a check mark icon. */
		children?: Snippet;
		/** Keeps the indicator in the DOM, for each checked state. */
		forceMount?: boolean;
		/** The CSS class names of the element. */
		class?: string;
	} & Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'>;

	let {
		children,
		forceMount = false,
		class: className = '',
		...restProps
	}: MenuItemIndicatorProps = $props();

	const item = getMenuItemCheckedContext();
	if (!item) {
		throw new Error(
			'Menu.ItemIndicator must be used inside a Menu.CheckboxItem or a Menu.RadioItem'
		);
	}
	const itemState = item;

	const shouldRender = $derived(forceMount || itemState.checked);
</script>

{#if shouldRender}
	<span
		{...restProps}
		aria-hidden="true"
		class={className}
		data-menu-item-indicator="true"
		data-state={itemState.checked ? 'checked' : 'unchecked'}
	>
		{#if children}
			{@render children()}
		{:else}
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 16 16"
				fill="currentColor"
				style="width:1rem;height:1rem"
			>
				<path
					fill-rule="evenodd"
					d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z"
					clip-rule="evenodd"
				/>
			</svg>
		{/if}
	</span>
{/if}
