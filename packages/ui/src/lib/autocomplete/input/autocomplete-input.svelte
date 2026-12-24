<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { TypedBeforeHydration } from '../../primitives/typed-before-hydration.svelte.js';
	import { untrack } from 'svelte';
	import { useAutocompleteContext } from '../root/context.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';

	type AutocompleteInputProps = HTMLInputAttributes & {
		/** The accessible name of the input. */
		'aria-label'?: string;
		/** The id of the element that gives this input its name. */
		'aria-labelledby'?: string;
		/** The id of the element that describes this input, for example the instructions. */
		'aria-describedby'?: string;
		class?: string;
	};

	function composeEventHandlers<TEvent extends Event>(
		internalHandler: ((event: TEvent) => void) | undefined,
		externalHandler: ((event: TEvent) => void) | undefined
	): (event: TEvent) => void {
		return (event: TEvent) => {
			internalHandler?.(event);
			externalHandler?.(event);
		};
	}

	const generatedId = $props.id();

	let {
		id,
		class: className,
		oninput: onInputExternal,
		onfocus: onFocusExternal,
		onmousedown: onMouseDownExternal,
		onpointerdown: onPointerDownExternal,
		onblur: onBlurExternal,
		onkeydown: onKeyDownExternal,
		element = $bindable(),
		...restProps
	}: AutocompleteInputProps & { element?: HTMLInputElement | null } = $props();

	const ctx = useAutocompleteContext();
	const field = ctx.field;
	const resolvedId = untrack(() => (field ? field.claim(id) : id)) ?? generatedId;
	// svelte-ignore state_referenced_locally
	const attributes = field?.merge(restProps) ?? restProps;

	let inputRef = $state<HTMLInputElement | null>(null);
	const typed = new TypedBeforeHydration(() => inputRef);

	let isFocused = $state(false);
	let isFocusVisible = $state(false);

	// Single source of "focus": when an option is virtually active, the option owns
	// the focused presentation and the input must NOT appear focused (RAC parity).
	const hasActiveOption = $derived(ctx.focusedItemId !== null);
	const showFocused = $derived(isFocused && !hasActiveOption);
	const showFocusVisible = $derived(showFocused && isFocusVisible);

	$effect(() => {
		element = inputRef;
		ctx.setInputRef(inputRef);
	});

	function handleInput(event: Event) {
		ctx.setInputValue((event.target as HTMLInputElement).value);
	}

	function handleFocus() {
		isFocused = true;
		isFocusVisible = shouldShowFocusVisible(inputRef);
		// The active option shows the focus in the place of the input.
		ctx.setFocusVisible(isFocusVisible);
	}

	function handleBlur() {
		isFocused = false;
		isFocusVisible = false;
	}

	function handleMouseDown(event: MouseEvent) {
		trackInteractionModality(event, inputRef);
		isFocusVisible = false;
		ctx.setFocusVisible(false);
	}

	function handlePointerDown(event: PointerEvent) {
		trackInteractionModality(event, inputRef);
		isFocusVisible = false;
		ctx.setFocusVisible(false);
	}

	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, inputRef);
		isFocusVisible = isFocused ? true : shouldShowFocusVisible(inputRef);
		ctx.setFocusVisible(isFocusVisible);
		ctx.handleKeydown(event);
	}
</script>

<input
	bind:this={inputRef}
	type="text"
	role="searchbox"
	aria-autocomplete="list"
	aria-controls={`autocomplete-listbox-${ctx.instanceId}`}
	aria-activedescendant={ctx.focusedItemId !== null
		? `autocomplete-item-${ctx.instanceId}-${ctx.focusedItemId}`
		: undefined}
	autocomplete="off"
	bind:value={() => typed.read(ctx.inputValue), typed.adopt}
	disabled={ctx.isDisabled}
	readonly={ctx.isReadOnly}
	aria-disabled={ctx.isDisabled || undefined}
	aria-readonly={ctx.isReadOnly || undefined}
	data-input-root="true"
	data-disabled={ctx.isDisabled || undefined}
	data-readonly={ctx.isReadOnly || undefined}
	data-focused={showFocused || undefined}
	data-focus-visible={showFocusVisible || undefined}
	oninput={composeEventHandlers(handleInput, onInputExternal ?? undefined)}
	onfocus={composeEventHandlers(handleFocus, onFocusExternal ?? undefined)}
	onmousedown={composeEventHandlers(handleMouseDown, onMouseDownExternal ?? undefined)}
	onpointerdown={composeEventHandlers(handlePointerDown, onPointerDownExternal ?? undefined)}
	onblur={composeEventHandlers(handleBlur, onBlurExternal ?? undefined)}
	onkeydown={composeEventHandlers(handleKeyDown, onKeyDownExternal ?? undefined)}
	class={className}
	{...attributes}
	id={resolvedId}
/>
