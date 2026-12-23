<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import { TAGS_INPUT_CLEAR, localize } from '../../internal/localized-strings.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { useTagsInputContext } from '../root/context.svelte.js';

	type TagsInputClearProps = Omit<
		ComponentProps<typeof ButtonRoot>,
		'children' | 'class' | 'type' | 'disabled' | 'pending' | 'pressed' | 'focusableWhenDisabled'
	> & {
		/** The CSS class names of the element. */
		class?: string;
		/** The content of the button. If you give none, the component shows an "x" icon. */
		children?: Snippet;
	};

	/**
	 * TagsInput.Clear — the button that removes all of the tags and the typed text.
	 *
	 * It is not in the tab order, because `Backspace` in the text field removes the tags.
	 */
	let {
		class: className,
		children,
		tabindex = -1,
		'aria-label': ariaLabel,
		onclick,
		onmousedown,
		...restProps
	}: TagsInputClearProps = $props();

	const ctx = useTagsInputContext('TagsInput.Clear');

	function handleClick() {
		ctx.clear();
		ctx.focusField();
	}
</script>

<ButtonRoot
	{...restProps}
	type="button"
	{tabindex}
	aria-label={ariaLabel ?? localize(ctx.options.locale, TAGS_INPUT_CLEAR)}
	disabled={!ctx.canEdit || ctx.isEmpty}
	class={className}
	data-tags-input-clear="true"
	onmousedown={composeEventHandlers(
		(event: MouseEvent) => event.preventDefault(),
		onmousedown ?? undefined
	)}
	onclick={composeEventHandlers(handleClick, onclick ?? undefined)}
>
	{#if children}
		{@render children()}
	{:else}
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="16"
			height="16"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M18 6 6 18" />
			<path d="m6 6 12 12" />
		</svg>
	{/if}
</ButtonRoot>
