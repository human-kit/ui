<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { getContext } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import { TAG_CONTEXT_KEY, type TagContext } from '../tag/combobox-tag.svelte';
	import { tagBesidePress, watchPresses } from '../../internal/press-beside-button.js';

	/**
	 * ComboBox.TagRemove - Remove button for a tag.
	 * Must be used inside ComboBox.Tag. It is not in the page while the user cannot change the tags.
	 */
	type ComboBoxTagRemoveProps = {
		/** The content of the button. The default is an X icon. */
		children?: Snippet;
		class?: string;
		/**
		 * The accessible name of the button. The default is `Remove <tag label>`. Replace it to
		 * translate the verb, or to name the tag with a different text. The default label is the raw
		 * value when `items` of the root does not have it and its option was never in the DOM.
		 */
		'aria-label'?: string;
	} & Omit<HTMLButtonAttributes, 'class' | 'children' | 'type' | 'onclick' | 'aria-label'>;

	let {
		children,
		class: className,
		'aria-label': ariaLabel,
		...restProps
	}: ComboBoxTagRemoveProps = $props();

	const maybeTagCtx = getContext<TagContext | undefined>(TAG_CONTEXT_KEY);

	if (!maybeTagCtx) {
		throw new Error('ComboBox.TagRemove must be used within a ComboBox.Tag');
	}

	// Re-assign after the guard so the narrowed type reaches the template.
	const tagCtx = maybeTagCtx;

	$effect(watchPresses);

	function handleClick(e: MouseEvent & { currentTarget: Element }) {
		e.preventDefault();
		// A count of 0 is a click from a key, a script or a screen reader: it has no finger.
		const beside = e.detail > 0 ? tagBesidePress(e.currentTarget) : null;
		// A tap on its own tag goes on to the tag. One on another tag is for no part.
		if (beside?.contains(e.currentTarget)) return;
		e.stopPropagation();
		if (!beside) tagCtx.remove();
	}
</script>

{#if !tagCtx.disabled && !tagCtx.readonly}
	<ButtonRoot
		type="button"
		onclick={handleClick}
		aria-label={ariaLabel ?? `Remove ${tagCtx.label}`}
		tabindex={-1}
		class={className}
		{...restProps}
	>
		{#if children}
			{@render children()}
		{:else}
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 16 16"
				fill="currentColor"
				style="width:0.875rem;height:0.875rem"
			>
				<path
					d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z"
				/>
			</svg>
		{/if}
	</ButtonRoot>
{/if}
