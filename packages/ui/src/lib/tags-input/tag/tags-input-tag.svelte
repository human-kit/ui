<script lang="ts">
	import { getContext, untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { TAG_CONTEXT_KEY, type TagContext } from '../../combobox/tag/combobox-tag.svelte';
	import { isComposingKey } from '../../internal/composition.js';
	import { TAGS_INPUT_EDIT, localize } from '../../internal/localized-strings.js';
	import { tagBesidePress } from '../../internal/press-beside-button.js';
	import { trackPhase } from '../../primitives/presence.svelte.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { keepsFocus, useTagsInputContext } from '../root/context.svelte.js';

	type TagsInputTagProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class' | 'id'> & {
		/** The text of the tag, and a `TagsInput.TagRemove`. */
		children: Snippet;
		/** The CSS class names of the element. */
		class?: string;
		/** The class of the text field that takes the place of the content during an edit. */
		editClass?: string;
		/** A bindable reference to the element. */
		element?: HTMLSpanElement | null;
	};

	/**
	 * TagsInput.Tag — one tag.
	 */
	let {
		children,
		class: className,
		editClass,
		element: elementProp = $bindable(),
		onmousedown,
		onclick,
		ondblclick,
		...restProps
	}: TagsInputTagProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLSpanElement | null>(null);

	const ctx = useTagsInputContext('TagsInput.Tag');
	const maybeTag = getContext<TagContext | undefined>(TAG_CONTEXT_KEY);
	if (!maybeTag) throw new Error('TagsInput.Tag must be used inside a TagsInput.Tags');
	const tag = maybeTag;

	const id = $derived(String(tag.id));
	const active = $derived(ctx.active?.id === id);
	const editing = $derived(ctx.editing === id);
	const exiting = $derived(ctx.isExiting(id));
	let entering = $state(ctx.isMounted);
	let starting = $state(ctx.isMounted);
	let editRef = $state<HTMLInputElement | null>(null);

	$effect(() => ctx.registerTag(id));

	$effect(() => {
		if (!element || !(exiting || untrack(() => entering))) return;
		if (exiting) {
			entering = starting = false;
			return trackPhase(
				element,
				'exit',
				() => {},
				() => ctx.endExit(id)
			);
		}
		return trackPhase(
			element,
			'enter',
			() => (starting = false),
			() => (entering = false)
		);
	});

	$effect(() => {
		editRef?.focus();
		editRef?.select();
	});

	/** A control in the tag has its own events. A tap on the tag that went to its remove button does not. */
	function isControl(event: Event): boolean {
		const control = (event.target as Element).closest('input, button, a');
		if (!control?.matches('[data-tags-input-tag-remove]')) return control !== null;
		return tagBesidePress(control) !== element;
	}

	function handleMouseDown(event: MouseEvent) {
		// The focus stays in the text field: the tag has a virtual focus.
		if (!isControl(event)) event.preventDefault();
	}

	function handleClick(event: MouseEvent) {
		if (isControl(event) || ctx.options.disabled) return;
		ctx.focusField();
		ctx.setActive(id);
	}

	function handleDoubleClick(event: MouseEvent) {
		if (!isControl(event)) ctx.startEdit(id);
	}

	function handleEditKeydown(event: KeyboardEvent) {
		if (isComposingKey(event)) return;
		if (event.key === 'Escape') ctx.cancelEdit();
		else if (event.key === 'Enter') ctx.commitEdit();
		else return;
		// The key does not submit the form and does not close a dialog around the field.
		event.preventDefault();
		event.stopPropagation();
		if (ctx.editing === null) ctx.focusField();
	}

	function handleEditBlur(event: FocusEvent & { currentTarget: HTMLInputElement }) {
		// The end of an edit removes the field, and that is also a blur.
		if (ctx.editing !== id || keepsFocus(event.currentTarget)) return;
		// The old text comes back. The rejection stays, thus the user can read why.
		if (!ctx.commitEdit()) ctx.editing = null;
		ctx.setActive(null);
	}
</script>

<!-- The keys for the tag are on the text field, which has the focus. -->
<span
	{...restProps}
	bind:this={() => element, (node) => (elementProp = element = node)}
	role="listitem"
	{id}
	class={className}
	data-tags-input-tag="true"
	data-disabled={ctx.options.disabled || undefined}
	data-readonly={ctx.options.readonly || undefined}
	data-focused={active || undefined}
	data-focus-visible={(active && ctx.fieldFocusVisible) || undefined}
	data-editing={editing || undefined}
	data-duplicate={ctx.duplicate === id || undefined}
	data-entering={(entering && !exiting) || undefined}
	data-exiting={exiting || undefined}
	data-starting-style={(starting && !exiting) || undefined}
	data-ending-style={exiting || undefined}
	inert={exiting}
	onmousedown={composeEventHandlers(handleMouseDown, onmousedown ?? undefined)}
	onclick={composeEventHandlers(handleClick, onclick ?? undefined)}
	ondblclick={composeEventHandlers(handleDoubleClick, ondblclick ?? undefined)}
>
	{#if editing}
		<input
			bind:this={editRef}
			bind:value={ctx.draft}
			type="text"
			autocomplete="off"
			class={editClass}
			size={Math.max(ctx.draft.length, 1)}
			aria-label={localize(ctx.options.locale, TAGS_INPUT_EDIT, { tag: tag.label })}
			aria-invalid={ctx.rejection ? 'true' : undefined}
			data-tags-input-edit="true"
			oninput={() => (ctx.rejection = null)}
			onkeydown={handleEditKeydown}
			onblur={handleEditBlur}
		/>
	{:else}
		{@render children()}
	{/if}
</span>
