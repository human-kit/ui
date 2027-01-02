<script lang="ts" module>
	import {
		NUMBER_FIELD_DECREMENT,
		NUMBER_FIELD_ENTER_VALID_NUMBER,
		NUMBER_FIELD_INCREMENT,
		NUMBER_FIELD_INVALID_VALUE,
		NUMBER_FIELD_VALUE_BETWEEN,
		NUMBER_FIELD_VALUE_GREATER_OR_EQUAL,
		NUMBER_FIELD_VALUE_LESS_OR_EQUAL,
		localize
	} from '../../internal/localized-strings.js';
	import { untrack } from 'svelte';
	import { IdRegistry } from '../../primitives/register-at-setup.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { NumberFieldInputState } from './context.js';

	// The attributes that the root renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'id',
		'data-number-field-root',
		'data-disabled',
		'data-readonly',
		'data-required',
		'data-invalid',
		'data-focus-within',
		'data-scrubbing'
	]);

	// The interaction state of a field in one signal: a page can mount hundreds of fields, and a
	// signal for each flag of each one is memory that buys nothing until the user interacts.
	const FOCUSED = 1;
	const FOCUS_VISIBLE = 2;
	const FOCUS_WITHIN = 4;
	const SCRUBBING = 8;
	const INPUT_INVALID = 16;
	// The bits of `view` past the interaction flags.
	const DISABLED = 32;
	const READONLY = 64;
	const REQUIRED = 128;
	const INVALID = 256;
	const OUT_OF_RANGE = 512;

	type FormState = { name?: string; value: string; disabled?: boolean };

	/**
	 * The element of the root, and the hidden input that carries the value in a form, after the
	 * children, with a `name` only. The input is kept by hand in the template effect of the root,
	 * as the rest props are, rather than with a block.
	 *
	 * The server renders the input after the children. Hydration goes through the children of the
	 * server's markup before the template effect runs, and finds nothing after them: the server's
	 * input steps out of the way when the element comes, and the template effect puts it back.
	 */
	class RootPart extends ElementPart {
		#hidden: HTMLInputElement | null = null;
		// The template effect has run: the children are in.
		#ready = false;
		readonly #form: () => FormState;

		constructor(
			props: Record<string | symbol, unknown>,
			form: () => FormState,
			bind: (element: HTMLElement | null) => void,
			content: () => unknown
		) {
			super(props, OWN_PROPS, undefined, bind, content);
			this.#form = form;
		}

		override get sync(): undefined {
			this.#syncHidden(this.#form());
			return super.sync;
		}

		override connect(element: Element | null, from?: Element) {
			if (element && !this.#ready) {
				this.#hidden = element.querySelector(':scope > [data-number-field-hidden-input]');
				this.#hidden?.remove();
			}
			super.connect(element, from);
			// New children empty the element first (see `hostContent`): the input goes back.
			if (element && this.#ready) untrack(() => this.#syncHidden(this.#form()));
		}

		#syncHidden(form: FormState) {
			const root = this.element;
			if (!root) return;
			this.#ready = true;
			let hidden = this.#hidden;
			if (!form.name) {
				hidden?.remove();
				return;
			}
			if (!hidden) {
				hidden = this.#hidden = document.createElement('input');
				hidden.type = 'hidden';
				hidden.setAttribute('data-number-field-hidden-input', 'true');
			}
			if (hidden.parentNode !== root) root.appendChild(hidden);
			hidden.name = form.name;
			hidden.value = form.value;
			hidden.disabled = !!form.disabled;
		}
	}

	function normalizeValue(value: number | null | undefined): number | null {
		return typeof value === 'number' && Number.isFinite(value) ? value : null;
	}

	function resolveValidationMessage(
		locale: string | undefined,
		inputState: NumberFieldInputState,
		isInvalid: boolean,
		inputInvalid: boolean,
		outOfRange: boolean,
		min: number | undefined,
		max: number | undefined
	): string {
		if (
			inputState !== 'out-of-range' &&
			(inputState === 'partial' || inputState === 'invalid' || inputInvalid)
		) {
			return localize(locale, NUMBER_FIELD_ENTER_VALID_NUMBER);
		}

		if (inputState === 'out-of-range' || outOfRange) {
			if (min !== undefined && max !== undefined) {
				return localize(locale, NUMBER_FIELD_VALUE_BETWEEN, { min, max });
			}
			if (min !== undefined) {
				return localize(locale, NUMBER_FIELD_VALUE_GREATER_OR_EQUAL, { min });
			}
			if (max !== undefined) {
				return localize(locale, NUMBER_FIELD_VALUE_LESS_OR_EQUAL, { max });
			}
		}

		if (isInvalid) return localize(locale, NUMBER_FIELD_INVALID_VALUE);

		return '';
	}
</script>

<script lang="ts">
	import { onFormReset } from '../../primitives/form-reset.js';
	import { browser } from '../../internal/environment.js';
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { takeField } from '../../primitives/field-context.js';
	import { storeReader } from '../../internal/store-reader.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import {
		clampNumber,
		formatNumberValue,
		isValueOutOfRange,
		parseNumberInput,
		resolveNumberFieldLocale,
		roundNumberValueToFormat,
		stepNumberValue,
		type NumberFieldStep
	} from './number-utils.js';
	import {
		setNumberFieldContext,
		type NumberFieldChangeReason,
		type NumberFieldContext
	} from './context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	type NumberFieldRootProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'id'> & {
		children?: Snippet;
		class?: string;
		id?: string;
		value?: number | null;
		defaultValue?: number | null;
		onChange?: (value: number | null) => void;
		formatOptions?: Intl.NumberFormatOptions;
		min?: number;
		max?: number;
		/** @default 1 */
		step?: NumberFieldStep;
		/** @default 0.1 */
		smallStep?: number;
		/** @default 10 */
		largeStep?: number;
		/** @default false */
		disabled?: boolean;
		/** @default false */
		readonly?: boolean;
		/** @default false */
		required?: boolean;
		/** @default false */
		invalid?: boolean;
		'aria-invalid'?: HTMLAttributes<HTMLDivElement>['aria-invalid'];
		/** @default false */
		allowWheelScrub?: boolean;
		/** @default false */
		allowOutOfRange?: boolean;
		/** @default false */
		snapOnStep?: boolean;
		name?: string;
		incrementAriaLabel?: string;
		decrementAriaLabel?: string;
	};

	const generatedId = $props.id();
	// Read through `storeReader` rather than `$localeStore`: the `$` syntax costs every field an
	// effect, also without a `LocaleProvider`, where there is no store at all.
	const readContextLocale = storeReader(useLocaleContextOptional()?.locale);

	// No defaults in the destructuring: a default costs a prop signal per instance, and a page
	// can mount hundreds of fields. The defaults live where the value is read.
	let {
		children,
		id,
		value: valueProp = $bindable(),
		defaultValue,
		onChange,
		formatOptions,
		min,
		max,
		step,
		smallStep,
		largeStep,
		disabled,
		readonly,
		required,
		invalid,
		'aria-invalid': ariaInvalid,
		allowWheelScrub,
		allowOutOfRange,
		snapOnStep,
		name,
		incrementAriaLabel,
		decrementAriaLabel,
		...restProps
	}: NumberFieldRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	const rootId = untrack(() => id) ?? generatedId;
	const field = takeField();
	const generatedInputId = field?.id ?? `${rootId}-input`;
	const inputIds = new IdRegistry();
	const initialValueProp = untrack(() => keptValue.value);
	const initialDefaultValue = untrack(() => defaultValue) ?? null;
	const initialFormatOptions = untrack(() => formatOptions);
	const initialLocale = resolveNumberFieldLocale(readContextLocale());
	const initialValue = normalizeValue(
		initialValueProp === undefined ? initialDefaultValue : initialValueProp
	);

	let valueInternal = $state.raw<number | null>(initialValue);
	let lastPublishedValue = $state.raw<number | null>(initialValue);
	let inputValue = $state.raw(formatNumberValue(initialValue, initialLocale, initialFormatOptions));
	let inputState = $state.raw<NumberFieldInputState>(initialValue === null ? 'empty' : 'synced');
	// `FOCUSED`, `FOCUS_VISIBLE`, `FOCUS_WITHIN`, `SCRUBBING` and `INPUT_INVALID`.
	let flags = $state(0);
	// Not reactive: nothing renders from them, only the handlers read them.
	let inputRef: HTMLInputElement | null = null;
	let rootRef: HTMLElement | null = null;

	function setFlag(flag: number, on: boolean) {
		const next = on ? flags | flag : flags & ~flag;
		if (next !== flags) flags = next;
	}

	const resolvedLocale = $derived(resolveNumberFieldLocale(readContextLocale()));
	const formattedValue = $derived(formatNumberValue(valueInternal, resolvedLocale, formatOptions));

	function isOutOfRange(): boolean {
		return inputState === 'out-of-range' || isValueOutOfRange(valueInternal, min, max);
	}

	// Everything the parts show about the field, in one number: a part reads one signal for all
	// of its state attributes instead of one for each.
	const view = $derived.by(() => {
		const outOfRange = isOutOfRange();
		const isInvalid =
			Boolean(invalid || field?.invalid) ||
			ariaInvalid === true ||
			ariaInvalid === 'true' ||
			(flags & INPUT_INVALID) !== 0 ||
			outOfRange;
		return (
			flags |
			(disabled || field?.disabled ? DISABLED : 0) |
			(readonly ? READONLY : 0) |
			(required || field?.required ? REQUIRED : 0) |
			(isInvalid ? INVALID : 0) |
			(outOfRange ? OUT_OF_RANGE : 0)
		);
	});

	if (initialValueProp === undefined || initialValueProp !== initialValue) {
		keptValue.value = initialValue;
	}

	// One effect for three duties, each a no-op unless its input changed: a disabled field drops
	// its focus and its scrub, a new `value` from the parent replaces the state, and a field that
	// the user is not editing shows the formatted value.
	$effect(() => {
		if (disabled || field?.disabled)
			setFlag(FOCUSED | FOCUS_VISIBLE | FOCUS_WITHIN | SCRUBBING, false);

		const nextValue = normalizeValue(keptValue.value);
		if (nextValue !== lastPublishedValue) {
			valueInternal = nextValue;
			lastPublishedValue = nextValue;
			setFlag(INPUT_INVALID, false);
			inputState = nextValue === null ? 'empty' : 'synced';
		}

		if (flags & (FOCUSED | SCRUBBING | INPUT_INVALID)) return;
		inputValue = formattedValue;
	});

	$effect(() => {
		// Re-evaluate an uncommitted draft when the constraints change so
		// `inputState` doesn't go stale — e.g. an out-of-range "99" draft with
		// max=10 must become valid (and commit) when max is raised to 100
		// without requiring the user to retype it.
		void min;
		void max;
		void formatOptions;
		void resolvedLocale;

		untrack(() => {
			if (inputState === 'synced' || inputState === 'empty') return;
			setInputValue(inputValue, 'input');
		});
	});

	function publishValue(nextValue: number | null, emitChange: boolean) {
		const normalizedValue = normalizeValue(nextValue);
		const didInternalChange = valueInternal !== normalizedValue;
		const didBindableChange = normalizeValue(keptValue.value) !== normalizedValue;

		if (!didInternalChange && !didBindableChange) return;

		valueInternal = normalizedValue;
		lastPublishedValue = normalizedValue;

		if (didBindableChange) {
			keptValue.value = normalizedValue;
		}

		if (emitChange && didInternalChange) {
			onChange?.(normalizedValue);
		}
	}

	function commitParsedValue(nextValue: number | null, emitChange: boolean) {
		if (nextValue === null) {
			publishValue(null, emitChange);
			setFlag(INPUT_INVALID, false);
			inputState = 'empty';
			inputValue = '';
			return;
		}

		publishValue(nextValue, emitChange);
		setFlag(INPUT_INVALID, false);
		inputState = 'synced';
		inputValue = formatNumberValue(nextValue, resolvedLocale, formatOptions);
	}

	function setInputRef(element: HTMLInputElement | null) {
		inputRef = element;
	}

	function setFocused(nextFocused: boolean) {
		setFlag(nextFocused ? FOCUSED : FOCUSED | FOCUS_VISIBLE, nextFocused);
	}

	function setFocusVisible(visible: boolean) {
		setFlag(FOCUS_VISIBLE, visible);
	}

	function syncFocusWithin() {
		// The focus of the document or of the shadow root that the field is in.
		const activeElement = (rootRef?.getRootNode() as Document | undefined)?.activeElement;
		const within = Boolean(activeElement && rootRef?.contains(activeElement));
		setFlag(FOCUS_WITHIN, within);
		if (!within || activeElement !== inputRef) {
			setFlag(FOCUS_VISIBLE, false);
		}
	}

	function setInputValue(nextInputValue: string, reason: NumberFieldChangeReason) {
		if (disabled || field?.disabled || readonly) return;

		inputValue = nextInputValue;
		const parsed = parseNumberInput(nextInputValue, resolvedLocale, formatOptions);

		if (parsed.kind === 'empty') {
			setFlag(INPUT_INVALID, false);
			inputState = 'empty';
			publishValue(null, true);
			return;
		}

		if (parsed.kind === 'valid') {
			const parsedOutOfRange = isValueOutOfRange(parsed.value, min, max);
			if (parsedOutOfRange && !allowOutOfRange) {
				setFlag(INPUT_INVALID, true);
				inputState = 'out-of-range';
				return;
			}

			setFlag(INPUT_INVALID, false);
			inputState = 'synced';
			publishValue(parsed.value, true);
			return;
		}

		setFlag(INPUT_INVALID, parsed.kind === 'invalid');
		inputState = parsed.kind;

		if (reason === 'input-clear') {
			publishValue(null, true);
		}
	}

	function commitInputValue() {
		if (disabled || field?.disabled || readonly) return;

		// This text gave its value when the user typed it. It is not read again: the format can show
		// less than the value has, and a field that only had the focus keeps its value.
		if (inputState === 'synced' || inputState === 'empty') {
			if (valueInternal !== null && !allowOutOfRange) {
				publishValue(clampNumber(valueInternal, min, max), true);
			}
			inputValue = formattedValue;
			return;
		}

		const parsed = parseNumberInput(inputValue, resolvedLocale, formatOptions);
		const committableValue =
			parsed.kind === 'valid' || parsed.kind === 'partial' ? parsed.value : null;

		if (committableValue !== null) {
			const parsedOutOfRange = isValueOutOfRange(committableValue, min, max);
			if (parsedOutOfRange && !allowOutOfRange) {
				const clampedValue = clampNumber(committableValue, min, max);
				publishValue(clampedValue, true);
				setFlag(INPUT_INVALID, false);
				inputState = 'synced';
				inputValue = formatNumberValue(clampedValue, resolvedLocale, formatOptions);
				return;
			}

			commitParsedValue(committableValue, true);
			return;
		}

		setFlag(INPUT_INVALID, false);
		inputState = valueInternal === null ? 'empty' : 'synced';
		inputValue = formattedValue;
	}

	function commitValue(nextValue: number) {
		if (disabled || field?.disabled || readonly) return;

		const clampedValue = clampNumber(nextValue, min, max);
		commitParsedValue(roundNumberValueToFormat(clampedValue, resolvedLocale, formatOptions), true);
	}

	function stepBy(
		direction: -1 | 1,
		options: { reason: NumberFieldChangeReason; multiplier?: number }
	) {
		if (disabled || field?.disabled || readonly) return;

		const steppedValue = stepNumberValue(valueInternal, direction, {
			min,
			max,
			step: step ?? 1,
			multiplier: options.multiplier,
			snapOnStep: Boolean(snapOnStep)
		});
		const nextValue = roundNumberValueToFormat(steppedValue, resolvedLocale, formatOptions);

		publishValue(nextValue, true);
		setFlag(INPUT_INVALID, false);
		inputState = 'synced';
		inputValue = formatNumberValue(nextValue, resolvedLocale, formatOptions);
	}

	function setScrubbing(nextScrubbing: boolean) {
		setFlag(SCRUBBING, nextScrubbing);
	}

	const numberFieldContext: NumberFieldContext = {
		get id() {
			return rootId;
		},
		get inputId() {
			return inputIds.last ?? generatedInputId;
		},
		field,
		registerInput: (id) => (id === undefined ? () => {} : inputIds.register(id)),
		get value() {
			return valueInternal;
		},
		get inputValue() {
			return inputValue;
		},
		get inputState() {
			return inputState;
		},
		get formValue() {
			return valueInternal === null ? '' : String(valueInternal);
		},
		get formattedValue() {
			return formattedValue;
		},
		get ariaValueNow() {
			return inputState === 'synced' && valueInternal !== null ? valueInternal : undefined;
		},
		get ariaValueText() {
			return inputState === 'synced' && valueInternal !== null ? formattedValue : undefined;
		},
		get validationMessage() {
			const current = view;
			return resolveValidationMessage(
				resolvedLocale,
				inputState,
				Boolean(invalid),
				(current & INPUT_INVALID) !== 0,
				(current & OUT_OF_RANGE) !== 0,
				min,
				max
			);
		},
		get min() {
			return min;
		},
		get max() {
			return max;
		},
		get step() {
			return step ?? 1;
		},
		get smallStep() {
			return smallStep ?? 0.1;
		},
		get largeStep() {
			return largeStep ?? 10;
		},
		get isDisabled() {
			return (view & DISABLED) !== 0;
		},
		get isReadOnly() {
			return (view & READONLY) !== 0;
		},
		get isRequired() {
			return (view & REQUIRED) !== 0;
		},
		get isInvalid() {
			return (view & INVALID) !== 0;
		},
		get isOutOfRange() {
			return (view & OUT_OF_RANGE) !== 0;
		},
		get allowWheelScrub() {
			return Boolean(allowWheelScrub);
		},
		get allowOutOfRange() {
			return Boolean(allowOutOfRange);
		},
		get snapOnStep() {
			return Boolean(snapOnStep);
		},
		get incrementAriaLabel() {
			return incrementAriaLabel ?? localize(resolvedLocale, NUMBER_FIELD_INCREMENT);
		},
		get decrementAriaLabel() {
			return decrementAriaLabel ?? localize(resolvedLocale, NUMBER_FIELD_DECREMENT);
		},
		get focused() {
			return (view & FOCUSED) !== 0;
		},
		get focusVisible() {
			return (view & FOCUS_VISIBLE) !== 0;
		},
		get focusWithin() {
			return (view & FOCUS_WITHIN) !== 0;
		},
		get scrubbing() {
			return (view & SCRUBBING) !== 0;
		},
		get inputRef() {
			return inputRef;
		},
		setInputRef,
		setFocused,
		setFocusVisible,
		syncFocusWithin,
		setInputValue,
		commitInputValue,
		commitValue,
		stepBy,
		setScrubbing
	};

	setNumberFieldContext(numberFieldContext);
	field?.track(() => valueInternal);

	// The client renders the root without a spread or a binding (see `ElementPart`); the server
	// renders a spread. `browser` is a constant of the build, read here so that a bundler drops
	// the server copy.
	// svelte-ignore state_referenced_locally
	const host = new RootPart(
		restProps,
		() => ({
			name: name ?? field?.name,
			value: numberFieldContext.formValue,
			disabled: numberFieldContext.isDisabled
		}),
		(node) => {
			rootRef = node;
			if (node) onFormReset(node, () => commitParsedValue(initialValue, true));
		},
		() => children
	);
	// The template reads `sync` as a property (`sync ?? value`), not through a call: Svelte memoizes
	// a call in an attribute with a derived of its own, one more per instance.
	// svelte-ignore state_referenced_locally
	const render = browser ? rootClient : (name ?? field?.name) ? rootServer : rootServerWithoutName;

	function serverAttributes() {
		return {
			...restProps,
			id: rootId,
			'data-number-field-root': 'true',
			'data-disabled': (view & DISABLED) !== 0 || undefined,
			'data-readonly': (view & READONLY) !== 0 || undefined,
			'data-required': (view & REQUIRED) !== 0 || undefined,
			'data-invalid': (view & INVALID) !== 0 || undefined,
			'data-focus-within': (view & FOCUS_WITHIN) !== 0 || undefined,
			'data-scrubbing': (view & SCRUBBING) !== 0 || undefined
		};
	}
</script>

{#snippet rootClient()}
	<div
		id={host.sync ?? rootId}
		data-number-field-root="true"
		data-disabled={(view & DISABLED) !== 0 || undefined}
		data-readonly={(view & READONLY) !== 0 || undefined}
		data-required={(view & REQUIRED) !== 0 || undefined}
		data-invalid={(view & INVALID) !== 0 || undefined}
		data-focus-within={(view & FOCUS_WITHIN) !== 0 || undefined}
		data-scrubbing={(view & SCRUBBING) !== 0 || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

<!-- Two snippets and not a block around the input, which would leave its markers after the
     children, where the client finds nothing. Without a `name` there is no input: one that the
     client takes away moves the children of a root with a rule for its last child. -->
{#snippet rootServer()}
	<div {...serverAttributes()}>
		{@render children?.()}<input
			type="hidden"
			name={name ?? field?.name}
			value={numberFieldContext.formValue}
			disabled={numberFieldContext.isDisabled || undefined}
			data-number-field-hidden-input="true"
		/>
	</div>
{/snippet}

{#snippet rootServerWithoutName()}
	<div {...serverAttributes()}>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
