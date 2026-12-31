<script lang="ts">
	import { readable } from 'svelte/store';
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { TAGS_INPUT_PENDING, localize } from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { takeField } from '../../primitives/field-context.js';
	import { watchFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { onFormReset } from '../../primitives/form-reset.js';
	import { shouldShowFocusVisible } from '../../primitives/input-modality.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { isAriaInvalidValue } from '../../utils/aria-invalid.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import {
		TagsInputContext,
		setTagsInputContext,
		type TagsInputChangeDetails,
		type TagsInputHelpers,
		type TagsInputRejection,
		type TagsInputValidate
	} from './context.svelte.js';

	type TagsInputRootProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'id'> & {
		/** The parts. The snippet gets `add`, `remove`, `clear` and the last `rejection`. */
		children?: Snippet<[TagsInputHelpers]>;
		/** The CSS class names of the element. */
		class?: string;
		/** The id of the root element. If you give none, the component makes one. */
		id?: string;
		/** The tags. You can bind it with `bind:value`. */
		value?: string[];
		/** The tags at the start, for when you give no `value`. A form reset goes back to them. */
		defaultValue?: string[];
		/**
		 * The component calls it when the list of the tags changes. The details have the `reason`, the
		 * tags in `added` and `removed`, and all of the `previous` tags. To undo, write `previous` back.
		 */
		onChange?: (value: string[], details: TagsInputChangeDetails) => void;
		/** The component calls it for each tag that it does not accept, with the reason and a message. */
		onReject?: (rejection: TagsInputRejection) => void;
		/** The texts that end a tag. `Enter` always ends a tag, and a line break does in a paste. */
		delimiters?: string[];
		/** Makes a tag from the typed text when the focus leaves the field. */
		addOnBlur?: boolean;
		/** The user can change the text of a tag: a double click, or `Enter` or `F2` on the tag. */
		editable?: boolean;
		/** The largest number of tags. */
		max?: number;
		/** Accepts a tag that is already in the list. */
		allowDuplicates?: boolean;
		/**
		 * The check for each new tag: a regular expression, or a function. The function returns
		 * `true`, `false`, or a message for the user.
		 */
		validate?: TagsInputValidate;
		/** Changes each text before the checks, for example to lower case. The default is a trim. */
		normalize?: (tag: string) => string;
		/** Disables the field and the tags. */
		disabled?: boolean;
		/** The user can read the tags but not change them. */
		readonly?: boolean;
		/** The form must have one tag or more. */
		required?: boolean;
		/** Marks the value as invalid. The text field gets `aria-invalid`. */
		invalid?: boolean;
		/** Marks the value as invalid, the same as `invalid`. */
		'aria-invalid'?: HTMLAttributes<HTMLDivElement>['aria-invalid'];
		/** The name in a form. The form submits one entry with this name for each tag. */
		name?: string;
		/** A bindable reference to the root element. */
		element?: HTMLDivElement | null;
	};

	/**
	 * TagsInput.Root — the values and the keys of the field.
	 */
	const generatedId = $props.id();
	const localeStore = useLocaleContextOptional()?.locale ?? readable<string | undefined>(undefined);

	let {
		children,
		class: className,
		id,
		value: valueProp = $bindable<string[] | undefined>(undefined),
		defaultValue = [],
		onChange,
		onReject,
		delimiters = [','],
		addOnBlur = false,
		editable = false,
		max,
		allowDuplicates = false,
		validate,
		normalize,
		disabled = false,
		readonly = false,
		required = false,
		invalid = false,
		'aria-invalid': ariaInvalid,
		name,
		element = $bindable(),
		onfocusin,
		onfocusout,
		onkeydowncapture,
		oninputcapture,
		oncompositionendcapture,
		onpointerdowncapture,
		onpastecapture,
		onblurcapture,
		...restProps
	}: TagsInputRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	const rootId = untrack(() => id) ?? generatedId;
	// The field around this one. A `ComboBox` for suggestions, which is inside, then gets none.
	const field = takeField();
	const initialValue = untrack(() => keptValue.value ?? defaultValue);
	if (untrack(() => keptValue.value) === undefined) keptValue.value = initialValue;

	const tags = $derived(keptValue.value ?? []);
	const isDisabled = $derived(disabled || !!field?.disabled);
	const isRequired = $derived(required || !!field?.required);
	const isInvalid = $derived(Boolean(invalid || field?.invalid || isAriaInvalidValue(ariaInvalid)));
	const formName = $derived(name ?? field?.name);

	const ctx = new TagsInputContext({
		inputId: field?.id ?? `${rootId}-input`,
		field,
		get locale() {
			return $localeStore;
		},
		get tags() {
			return tags;
		},
		get disabled() {
			return isDisabled;
		},
		get readonly() {
			return readonly;
		},
		get required() {
			return isRequired;
		},
		get invalid() {
			return isInvalid;
		},
		get max() {
			return max;
		},
		get allowDuplicates() {
			return allowDuplicates;
		},
		get editable() {
			return editable;
		},
		get addOnBlur() {
			return addOnBlur;
		},
		get delimiters() {
			return delimiters;
		},
		get validate() {
			return validate;
		},
		get normalize() {
			return normalize;
		},
		initialTags: initialValue,
		setTags(next, details) {
			keptValue.value = next;
			onChange?.(next, details);
		},
		onReject: (rejection) => onReject?.(rejection)
	});
	setTagsInputContext(ctx);

	const helpers: TagsInputHelpers = {
		add: ctx.add,
		remove: ctx.remove,
		clear: ctx.clear,
		get rejection() {
			return ctx.rejection;
		}
	};

	watchFocusVisible({
		isFocused: () => ctx.fieldFocused,
		element: () => ctx.field,
		set: (visible) => (ctx.fieldFocusVisible = visible)
	});

	$effect(() => {
		const field = ctx.hasField ? ctx.field : null;
		if (field) onFormReset(field, ctx.reset);
	});

	$effect(() => {
		ctx.isMounted = true;
	});

	// A text that is not a tag yet fills the field, but it does not go with the form.
	$effect(() => {
		if (!ctx.hasField) return;
		const isPending = isRequired && tags.length === 0 && ctx.text.trim() !== '';
		ctx.field?.setCustomValidity(isPending ? localize($localeStore, TAGS_INPUT_PENDING) : '');
	});

	// After the effect above: the field checks a new value, and the message of the text must be gone.
	field?.track(() => tags);

	function handleFocusIn(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		const { field } = ctx;
		ctx.focusWithin = true;
		ctx.fieldFocused = event.target === field;
		ctx.fieldFocusVisible = ctx.fieldFocused && shouldShowFocusVisible(field);
		onfocusin?.(event);
	}

	function handleFocusOut(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		ctx.fieldFocused = false;
		ctx.focusWithin = event.currentTarget.contains(event.relatedTarget as Node | null);
		onfocusout?.(event);
	}
</script>

<div
	{...restProps}
	bind:this={() => ctx.root, (node) => (ctx.root = element = node)}
	id={rootId}
	class={className}
	data-tags-input-root="true"
	data-empty={ctx.isEmpty || undefined}
	data-disabled={isDisabled || undefined}
	data-readonly={readonly || undefined}
	data-required={isRequired || undefined}
	data-invalid={isInvalid || ctx.rejection !== null || undefined}
	data-rejected={ctx.rejection?.reason}
	data-focus-within={(ctx.focusWithin && !isDisabled) || undefined}
	data-focus-visible={(ctx.fieldFocused && ctx.fieldFocusVisible && !isDisabled) || undefined}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onkeydowncapture={(event) => {
		if (!consumerPrevents(onkeydowncapture, event)) ctx.onKeydown(event);
	}}
	oninputcapture={(event) => {
		if (!consumerPrevents(oninputcapture, event)) ctx.onInput(event);
	}}
	oncompositionendcapture={(event) => {
		if (!consumerPrevents(oncompositionendcapture, event)) ctx.onCompositionend(event);
	}}
	onpointerdowncapture={(event) => {
		if (!consumerPrevents(onpointerdowncapture, event)) ctx.onPointerDown(event);
	}}
	onpastecapture={(event) => {
		if (!consumerPrevents(onpastecapture, event)) ctx.onPaste(event);
	}}
	onblurcapture={(event) => {
		if (!consumerPrevents(onblurcapture, event)) ctx.onBlur(event);
	}}
>
	{@render children?.(helpers)}
	{#if formName && !isDisabled}
		{#each ctx.items as item (item.id)}
			<input type="hidden" name={formName} value={item.value} />
		{/each}
	{/if}
</div>
