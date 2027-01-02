<script lang="ts">
	import { browser } from '../internal/environment.js';
	import { tick, untrack } from 'svelte';
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../primitives/input-modality.js';
	import { takeField } from '../primitives/field-context.js';
	import { onFormReset } from '../primitives/form-reset.js';
	import { TypedBeforeHydration } from '../primitives/typed-before-hydration.svelte.js';
	import { isAriaInvalidValue } from '../utils/aria-invalid.js';
	import type { ClassValue } from '../utils/cn.js';
	import { composeEventHandlers } from '../utils/compose-event-handlers.js';
	import { keptProp } from '../primitives/kept-prop.svelte.js';

	type AriaInvalidValue = HTMLTextareaAttributes['aria-invalid'];
	type TextAreaValue = HTMLTextareaAttributes['value'];

	type TextAreaProps = HTMLTextareaAttributes & {
		class?: ClassValue;
		disabled?: boolean | null;
		readonly?: boolean | null;
		invalid?: boolean;
		required?: boolean | null;
		value?: TextAreaValue;
		/** The value at the start, for when you give no `value`. A form reset goes back to it. */
		defaultValue?: TextAreaValue;
		element?: HTMLTextAreaElement | null;
		autoResize?: boolean;
		minRows?: number;
		maxRows?: number;
	};

	function parsePixelValue(value: string): number {
		const parsed = Number.parseFloat(value);
		return Number.isFinite(parsed) ? parsed : 0;
	}

	function resolveLineHeight(style: CSSStyleDeclaration): number {
		const lineHeight = parsePixelValue(style.lineHeight);
		if (lineHeight > 0) return lineHeight;

		const fontSize = parsePixelValue(style.fontSize);
		return fontSize > 0 ? fontSize * 1.2 : 19.2;
	}

	function resolveRowsHeight(
		rows: number | undefined,
		lineHeight: number,
		paddingSize: number,
		borderSize: number,
		isBorderBox: boolean
	): number | undefined {
		if (rows === undefined || !Number.isFinite(rows) || rows <= 0) return undefined;

		const rowHeight = Math.ceil(rows) * lineHeight;
		return isBorderBox ? rowHeight + paddingSize + borderSize : rowHeight;
	}

	const generatedId = $props.id();

	let {
		id,
		class: className,
		disabled: disabledProp = false,
		readonly = false,
		required: requiredProp = false,
		invalid = false,
		'aria-invalid': ariaInvalidProp,
		autofocus = false,
		value: valueProp = $bindable<TextAreaValue>(),
		defaultValue,
		element = $bindable(),
		autoResize = false,
		minRows,
		maxRows,
		oninput: onInputExternal,
		onfocus: onFocusExternal,
		onblur: onBlurExternal,
		onkeydown: onKeyDownExternal,
		onmousedown: onMouseDownExternal,
		onpointerdown: onPointerDownExternal,
		onmouseenter: onMouseEnterExternal,
		onmouseleave: onMouseLeaveExternal,
		...restProps
	}: TextAreaProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	const field = takeField();
	const resolvedId = untrack(() => (field ? field.claim(id) : id)) ?? generatedId;
	// svelte-ignore state_referenced_locally
	const attributes = field?.rest(restProps) ?? restProps;
	const disabled = $derived(disabledProp || field?.disabled);
	const required = $derived(requiredProp || field?.required);
	const initialValue = untrack(() => keptValue.value ?? defaultValue);
	if (initialValue !== untrack(() => keptValue.value)) keptValue.value = initialValue;

	let textAreaRef: HTMLTextAreaElement | null = $state(null);
	const typed = new TypedBeforeHydration(() => textAreaRef);
	let hovered = $state(false);
	let focused = $state(false);
	let focusVisible = $state(false);

	const resolvedInvalid = $derived(
		Boolean(invalid || field?.invalid || isAriaInvalidValue(ariaInvalidProp))
	);
	const renderedAriaInvalid = $derived.by<AriaInvalidValue | undefined>(() => {
		if (!resolvedInvalid) return undefined;
		return ariaInvalidProp === 'grammar' || ariaInvalidProp === 'spelling'
			? ariaInvalidProp
			: 'true';
	});

	$effect(() => {
		element = textAreaRef;
		if (textAreaRef) onFormReset(textAreaRef, () => (keptValue.value = initialValue));
		return () => {
			element = null;
		};
	});

	// Native `autofocus` only focuses the first autofocus element inserted per document, so it
	// silently fails for textareas that mount inside an already-open popover/dialog or remount as
	// a view swaps. Focus the element on mount instead so it works every time it appears.
	$effect(() => {
		if (autofocus && textAreaRef) {
			textAreaRef.focus();
		}
	});

	$effect(() => {
		if (!disabled) return;
		hovered = false;
		focused = false;
		focusVisible = false;
	});

	$effect(() => {
		const currentValue = keptValue.value;
		const currentMinRows = minRows;
		const currentMaxRows = maxRows;

		if (!autoResize || !textAreaRef) return;

		void currentValue;
		void currentMinRows;
		void currentMaxRows;

		void tick().then(resizeTextArea);
	});

	// A derived stops a spread that changes and gives the same value.
	const resizes = $derived(!!autoResize);
	$effect(() => {
		if (!resizes || !textAreaRef || typeof ResizeObserver === 'undefined') return;

		const { style } = textAreaRef;
		const { height, overflowY } = style;
		const observer = new ResizeObserver(() => {
			resizeTextArea();
		});

		observer.observe(textAreaRef);

		return () => {
			observer.disconnect();
			// Without `autoResize`, the height is the one of the consumer, or of the user who dragged it.
			style.height = height;
			style.overflowY = overflowY;
		};
	});

	function resizeTextArea() {
		const textArea = textAreaRef;
		if (!autoResize || !textArea) return;

		const style = window.getComputedStyle(textArea);
		const paddingSize = parsePixelValue(style.paddingTop) + parsePixelValue(style.paddingBottom);
		const borderSize =
			parsePixelValue(style.borderTopWidth) + parsePixelValue(style.borderBottomWidth);
		const isBorderBox = style.boxSizing === 'border-box';
		const lineHeight = resolveLineHeight(style);
		const minHeight = resolveRowsHeight(minRows, lineHeight, paddingSize, borderSize, isBorderBox);
		const normalizedMaxRows =
			maxRows !== undefined && minRows !== undefined && maxRows < minRows ? minRows : maxRows;
		const maxHeight = resolveRowsHeight(
			normalizedMaxRows,
			lineHeight,
			paddingSize,
			borderSize,
			isBorderBox
		);

		// The margin takes the height of the field for the measurement. Without it the page is shorter for
		// a moment, and the browser moves the scroll position of the page up.
		const { marginBottom } = textArea.style;
		textArea.style.marginBottom = style.height;
		textArea.style.height = 'auto';

		const scrollHeight = isBorderBox
			? textArea.scrollHeight + borderSize
			: textArea.scrollHeight - paddingSize;
		const desiredHeight = Math.max(scrollHeight, minHeight ?? 0);
		const resolvedHeight =
			maxHeight === undefined ? desiredHeight : Math.min(desiredHeight, maxHeight);

		textArea.style.height = `${resolvedHeight}px`;
		textArea.style.marginBottom = marginBottom;
		textArea.style.overflowY =
			maxHeight !== undefined && desiredHeight > maxHeight ? 'auto' : 'hidden';
	}

	/** The characters that fit on a line of a narrow field: more of them can wrap. */
	const SHORT_LINE = 30;

	/**
	 * The size of the server render with `autoResize`. The server cannot measure the text. When it
	 * surely has fewer or more lines than the limits, `rows` gives the exact height. If not, the
	 * browser sizes the field to its content, and `rows` is for a browser without `field-sizing`.
	 */
	function getServerSize(): { rows?: number; style?: string } {
		// As the measurement: the native height of the field, which has 2 rows, is a minimum too.
		const min = Math.max(Number(restProps.rows) || 2, minRows ?? 0);
		const max = maxRows === undefined ? Infinity : Math.max(maxRows, minRows ?? 0);
		const lines = String(keptValue.value ?? '').split('\n');
		if (lines.length >= max) return { rows: max };
		const mostLines = lines.reduce(
			(sum, line) => sum + Math.max(1, Math.ceil(line.length / SHORT_LINE)),
			0
		);
		if (mostLines <= min) return { rows: Math.min(min, max) };
		const limits = `min-height: ${min}lh;${max === Infinity ? '' : ` max-height: ${max}lh;`}`;
		return {
			rows: Math.min(Math.max(min, lines.length), max),
			style: `field-sizing: content; ${limits} ${restProps.style ?? ''}`
		};
	}

	const serverSize = !browser && untrack(() => autoResize) ? getServerSize() : undefined;

	function handleFocus() {
		if (disabled) return;
		focused = true;
		focusVisible = shouldShowFocusVisible(textAreaRef);
	}

	function handleBlur() {
		focused = false;
		focusVisible = false;
	}

	// In the middle of the text, the binding gives the key to the owner. It then compares the text that
	// the owner made of it, such as the same one in capitals, and puts the caret back. At the end the
	// caret stays at the end: an old Svelte puts it back in front of a longer text.
	function adopt(value: unknown) {
		typed.adopt(value);
		// A letter after the caret.
		if ((value as string)[textAreaRef?.selectionEnd as number]) keptValue.value = value as string;
	}

	function handleInput() {
		const text = textAreaRef!.value;
		// The binding can have given this text to the owner.
		if (text !== keptValue.value) keptValue.value = text;
		resizeTextArea();
	}

	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, textAreaRef);
		focusVisible = focused ? true : shouldShowFocusVisible(textAreaRef);
	}

	function handlePress(event: MouseEvent) {
		trackInteractionModality(event, textAreaRef);
		focusVisible = false;
	}

	function handleMouseEnter() {
		hovered = !disabled;
	}

	function handleMouseLeave() {
		hovered = false;
	}
</script>

<textarea
	{...attributes}
	rows={serverSize?.rows ?? attributes.rows}
	style={serverSize?.style ?? attributes.style}
	bind:this={textAreaRef}
	id={resolvedId}
	bind:value={() => typed.read(keptValue.value), adopt}
	{disabled}
	{readonly}
	{required}
	aria-invalid={renderedAriaInvalid}
	aria-readonly={readonly || undefined}
	aria-required={required || undefined}
	data-textarea-root="true"
	data-autoresize={autoResize || undefined}
	data-disabled={disabled || undefined}
	data-readonly={readonly || undefined}
	data-invalid={resolvedInvalid || undefined}
	data-required={required || undefined}
	data-hovered={hovered || undefined}
	data-focused={focused || undefined}
	data-focus-visible={focusVisible || undefined}
	oninput={composeEventHandlers(handleInput, onInputExternal ?? undefined)}
	onfocus={composeEventHandlers(handleFocus, onFocusExternal ?? undefined)}
	onblur={composeEventHandlers(handleBlur, onBlurExternal ?? undefined)}
	onkeydown={composeEventHandlers(handleKeyDown, onKeyDownExternal ?? undefined)}
	onmousedown={composeEventHandlers(handlePress, onMouseDownExternal ?? undefined)}
	onpointerdown={composeEventHandlers(handlePress, onPointerDownExternal ?? undefined)}
	onmouseenter={composeEventHandlers(handleMouseEnter, onMouseEnterExternal ?? undefined)}
	onmouseleave={composeEventHandlers(handleMouseLeave, onMouseLeaveExternal ?? undefined)}
	class={className}></textarea>
