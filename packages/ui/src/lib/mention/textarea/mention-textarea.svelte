<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import { useMentionContext } from '../root/context.js';
	import { useMentionTextField } from '../core/use-text-field.svelte.js';
	import type { MentionSegment, MentionToken } from '../core/markup.js';
	import type { MentionValueDetails } from '../core/text-field.svelte.js';
	import { TypedBeforeHydration } from '../../primitives/typed-before-hydration.svelte.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	type MentionTextareaProps = Omit<HTMLTextareaAttributes, 'value' | 'defaultValue'> & {
		/**
		 * The value, with each token written in the markup: `@[Ana Gómez](user:42)` by default. Use
		 * `bind:value`. The field shows the plain text, `@Ana Gómez`.
		 */
		value?: string;
		/** The value at the start, for when you give no `value`. */
		defaultValue?: string;
		/** The component calls it when the value changes, with the plain text and the token ranges. */
		onValueChange?: (value: string, details: MentionValueDetails) => void;
		/**
		 * Writes the segments as the value. Give it with `parse` to use your own markup. The default
		 * is `serializeMentions`.
		 */
		serialize?: (segments: MentionSegment[]) => string;
		/** Reads a value back into segments. The opposite of `serialize`. The default is `parseMentions`. */
		parse?: (value: string) => MentionSegment[];
		/** The text of a token in the field. The default is the trigger and the label: `@Ana Gómez`. */
		getTokenText?: (token: MentionToken) => string;
		/**
		 * The first `Backspace` at the end of a token selects the whole token, and the next one deletes
		 * it. The same applies to `Delete` at the start of a token. When it is off, a delete removes
		 * one character and the rest of the token becomes plain text.
		 * @default false
		 */
		atomicDelete?: boolean;
		/** The name of a hidden input with the value in the markup, for a form. */
		name?: string;
		/** The `<textarea>` element. */
		element?: HTMLTextAreaElement | null;
	};

	let {
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		serialize,
		parse,
		getTokenText,
		atomicDelete = false,
		name,
		element = $bindable(),
		oninput,
		onbeforeinput,
		onkeydown,
		onkeyup,
		onclick,
		onfocus,
		onblur,
		oncompositionstart,
		oncompositionend,
		onscroll,
		...restProps
	}: MentionTextareaProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	const ctx = useMentionContext('Mention.Textarea');
	let inputRef = $state.raw<HTMLTextAreaElement | null>(null);

	const host = useMentionTextField(
		ctx,
		() => ({
			value: keptValue.value,
			defaultValue,
			serialize,
			parse,
			getTokenText,
			atomicDelete,
			multiline: true,
			onValueChange
		}),
		(next) => (keptValue.value = next),
		() => inputRef
	);
	// After `host`: the field must be connected when the typed text is replayed.
	const typed = new TypedBeforeHydration(() => inputRef);

	$effect(() => {
		element = inputRef;
	});

	const controller = ctx.controller;
	const open = $derived(controller.open);
</script>

<!-- A textarea keeps its textbox role: HTML does not let it take the combobox role, and a textbox
     has no aria-expanded. The other attributes of a combobox are valid on it. -->
<textarea
	bind:this={inputRef}
	autocomplete="off"
	aria-autocomplete="list"
	aria-haspopup={open ? 'listbox' : undefined}
	aria-controls={open ? controller.listboxId : undefined}
	aria-activedescendant={open ? controller.activeOptionId : undefined}
	data-mention-field=""
	data-open={open || undefined}
	data-trigger={controller.match?.trigger}
	bind:value={() => typed.read(host.shownText), typed.adopt}
	oninput={composeEventHandlers(host.handleInput, oninput ?? undefined)}
	onbeforeinput={composeEventHandlers(host.handleBeforeInput, onbeforeinput ?? undefined)}
	onkeydown={composeEventHandlers(host.handleKeydown, onkeydown ?? undefined)}
	onkeyup={composeEventHandlers(host.handleCaretMove, onkeyup ?? undefined)}
	onclick={composeEventHandlers(host.handleCaretMove, onclick ?? undefined)}
	onfocus={composeEventHandlers(host.handleFocus, onfocus ?? undefined)}
	onblur={composeEventHandlers(host.handleBlur, onblur ?? undefined)}
	oncompositionstart={composeEventHandlers(
		host.handleCompositionStart,
		oncompositionstart ?? undefined
	)}
	oncompositionend={composeEventHandlers(host.handleCompositionEnd, oncompositionend ?? undefined)}
	onscroll={composeEventHandlers(host.handleScroll, onscroll ?? undefined)}
	{...restProps}></textarea>
{#if name}
	<input
		type="hidden"
		{name}
		form={restProps.form}
		disabled={restProps.disabled}
		value={host.value}
	/>
{/if}
