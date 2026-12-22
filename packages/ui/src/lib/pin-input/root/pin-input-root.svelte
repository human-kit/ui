<script lang="ts" module>
	// The attributes that the root renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'role',
		'aria-disabled',
		'data-pin-input-root',
		'data-complete',
		'data-disabled',
		'data-readonly',
		'data-required',
		'data-invalid',
		'data-focus-within',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import { takeField } from '../../primitives/field-context.js';
	import { untrack } from 'svelte';
	import { browser, dev } from '../../internal/environment.js';
	import { storeReader } from '../../internal/store-reader.js';
	import {
		PIN_INPUT_CHARACTER_LABEL,
		PIN_INPUT_DIGIT_LABEL,
		PIN_INPUT_LABEL,
		localize
	} from '../../internal/localized-strings.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { focusWithModality } from '../../primitives/input-modality.js';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import type { PinInputRootProps } from '../types.js';
	import {
		setPinInputContext,
		type PinInputChangeDetails,
		type PinInputContext
	} from './context.js';
	import {
		clampPinInputIndex,
		deletePinInputCharacter,
		filterPinInputText,
		getPinInputPattern,
		insertPinInputText
	} from './pin-input-utils.js';

	/**
	 * PinInput.Root — the value, the cells and the focus between them.
	 *
	 * The root is a `role="group"` around one `PinInput.Cell` for each character. Each cell is a
	 * real input, thus the telephone shows the correct keyboard, the password manager sees a
	 * field, and the code of a message fills the cells with one touch. The value has no holes:
	 * the characters fill the cells from the first one, and a character that goes away takes the
	 * ones after it one cell to the left.
	 */
	const generatedId = $props.id();

	// No defaults in the destructuring: a default costs a prop signal per instance. The defaults
	// live where the value is read.
	let {
		id: idProp,
		value = $bindable(),
		defaultValue,
		controlledValue,
		onChange,
		onComplete,
		length,
		type: typeProp,
		pattern,
		otp,
		mask,
		placeholder,
		blurOnComplete,
		disabled,
		readonly,
		required,
		invalid,
		name,
		form,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledBy,
		'aria-describedby': ariaDescribedBy,
		children,
		element = $bindable(),
		context = $bindable(),
		...restProps
	}: PinInputRootProps = $props();

	// Read through `storeReader` rather than `$store`, which costs every instance an effect.
	const readLocale = storeReader(getLocaleContext()?.locale);

	const instanceId = untrack(() => idProp) ?? generatedId;
	const field = takeField();
	const rootId = field?.id ?? `pin-input-${instanceId}`;

	// Not reactive: `hostContent` hands the element over before the template effect first runs.
	let rootRef: HTMLDivElement | null = null;
	// The hidden input of the form, and the form whose reset it listens for. Not reactive: the
	// template effect of the root keeps them (see `syncHiddenInput`).
	let hiddenInput: HTMLInputElement | null = null;
	let resetForm: HTMLFormElement | null = null;
	// The template effect has run: the children are in.
	let ready = false;
	let labelId: string | null = $state(null);
	let focusedIndex: number | null = $state(null);
	let focusVisible = $state(false);

	type CellRegistration = { inputRef: () => HTMLInputElement | null };
	// Not reactive: only the handlers read it.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const cells = new Map<number, CellRegistration>();

	// Functions rather than deriveds: each one is cheap, and a derived is memory per instance.
	const resolvedLength = () => Math.max(1, Math.floor(length ?? 6));
	const type = () => typeProp ?? 'numeric';

	// The props of the consumer go to the element by hand instead of with a spread, which brings
	// a large part of the runtime of Svelte into the bundle (see `syncRest`). The template reads
	// `sync` in its one effect. `hostContent` renders the children without a block, and hands the
	// element over (see `connect`) in place of a binding.
	const host: ContentHost & RestOwner & { readonly sync: undefined } = {
		rest: null,
		get sync() {
			if (rootRef) {
				syncRest(host, rootRef, restProps, OWN_PROPS);
				syncHiddenInput(rootRef);
			}
			return undefined;
		},
		get content() {
			return children;
		},
		connect(node) {
			if (node) {
				if (!ready) {
					// Hydration goes through the children of the server's markup before the template
					// effect runs, and finds nothing after them: the server's input steps out of the
					// way, and the template effect puts it back.
					hiddenInput = node.querySelector(':scope > [data-pin-input-value]');
					hiddenInput?.remove();
				}
				rootRef = node as HTMLDivElement;
				element = rootRef;
				// New children empty the element first (see `hostContent`): the input goes back.
				if (ready) untrack(() => syncHiddenInput(rootRef!));
			} else {
				rootRef = null;
				element = null;
				stopRest(host);
				listenForReset(null);
			}
		}
	};

	/**
	 * The hidden input that carries the whole value in a form, after the cells, with a `name`
	 * only. It is kept by hand in the template effect of the root, as the rest props are, rather
	 * than with a block and a binding.
	 */
	function syncHiddenInput(root: HTMLDivElement) {
		const current = currentValue();
		ready = true;
		const formName = name ?? field?.name;
		if (!formName) {
			hiddenInput?.remove();
			listenForReset(null);
			return;
		}
		if (!hiddenInput) {
			hiddenInput = document.createElement('input');
			hiddenInput.type = 'hidden';
			hiddenInput.setAttribute('data-pin-input-value', 'true');
		}
		if (hiddenInput.parentNode !== root) root.appendChild(hiddenInput);
		hiddenInput.name = formName;
		hiddenInput.disabled = pinInputContext.isDisabled;
		if (form) hiddenInput.setAttribute('form', form);
		else hiddenInput.removeAttribute('form');
		hiddenInput.value = current;
		listenForReset(hiddenInput.form);
	}

	function listenForReset(next: HTMLFormElement | null) {
		if (next === resetForm) return;
		resetForm?.removeEventListener('reset', handleFormReset);
		resetForm = next;
		next?.addEventListener('reset', handleFormReset);
	}

	// Read one time: the component writes the value back, thus a check that follows the value
	// would report the echo of its own write.
	if (dev && untrack(() => value !== undefined && defaultValue !== undefined)) {
		console.warn(
			'[PinInput]: Both "value" and "defaultValue" are provided. ' +
				'Use "value" for controlled mode or "defaultValue" for uncontrolled mode, not both.'
		);
	}

	// --- Value --------------------------------------------------------------------------------

	const initialValue = (untrack(() => value) ?? untrack(() => defaultValue) ?? '').slice(
		0,
		untrack(() => Math.max(1, Math.floor(length ?? 6)))
	);
	let valueInternal = $state(initialValue);

	// Controlled-ness is opt-in, not inferred: `bind:value` and `value={...}` are the same thing
	// at runtime. The prop wins whenever the consumer supplies it.
	const currentValue = () =>
		(controlledValue || value !== undefined ? (value ?? valueInternal) : valueInternal).slice(
			0,
			resolvedLength()
		);

	// A `bind:value` that starts undefined gets the value at mount, thus the parent reads the
	// default without a first change.
	if (untrack(() => !controlledValue && value === undefined)) value = initialValue;

	function publish(next: string, details: PinInputChangeDetails) {
		if (next === currentValue()) return;
		if (!controlledValue) {
			valueInternal = next;
			value = next;
		}
		onChange?.(next, details);
		if (next.length === resolvedLength()) onComplete?.(next);
	}

	function insertText(index: number, text: string, details: PinInputChangeDetails) {
		if (pinInputContext.isDisabled || readonly) return;
		const characters = filterPinInputText(text, getPinInputPattern(type(), pattern));
		if (!characters) return;

		const current = currentValue();
		const length = resolvedLength();
		const at = Math.min(Math.max(index, 0), current.length);
		const next = insertPinInputText(current, at, characters, length);
		publish(next, details);
		focusCell(at + characters.length);
		// The focus goes off after it moves: the move above would take it back.
		if (blurOnComplete && next.length === length) {
			cells
				.get(length - 1)
				?.inputRef()
				?.blur();
		}
	}

	function deleteCharacter(index: number, details: PinInputChangeDetails) {
		if (pinInputContext.isDisabled || readonly) return;
		publish(deletePinInputCharacter(currentValue(), index), details);
	}

	function clear(event?: Event) {
		if (pinInputContext.isDisabled || readonly) return;
		publish('', { reason: 'clear', event });
		focusCell(0);
	}

	// --- Focus --------------------------------------------------------------------------------

	function focusCell(index: number, modality: 'keyboard' | 'pointer' = 'keyboard') {
		if (pinInputContext.isDisabled) return;
		const target = clampPinInputIndex(index, currentValue(), resolvedLength());
		const input = cells.get(target)?.inputRef();
		if (!input) return;
		if (document.activeElement === input) {
			input.select();
			return;
		}
		focusWithModality(input, modality);
	}

	$effect(() => {
		if (!pinInputContext.isDisabled) return;
		focusedIndex = null;
		focusVisible = false;
	});

	// --- Form reset ---------------------------------------------------------------------------

	function handleFormReset() {
		// The browser resets the native inputs after the `reset` event; re-sync afterwards.
		queueMicrotask(() => {
			if (currentValue() === initialValue) return;
			if (!controlledValue) {
				valueInternal = initialValue;
				value = initialValue;
			}
			onChange?.(initialValue, { reason: 'form-reset' });
		});
	}

	// --- Context ------------------------------------------------------------------------------

	const pinInputContext: PinInputContext = {
		instanceId,
		rootId,
		get labelId() {
			return labelId;
		},
		get value() {
			return currentValue();
		},
		get length() {
			return resolvedLength();
		},
		get type() {
			return type();
		},
		get mask() {
			return !!mask;
		},
		get otp() {
			return !!otp;
		},
		get placeholder() {
			return placeholder;
		},
		get isDisabled() {
			return !!(disabled || field?.disabled);
		},
		get isReadOnly() {
			return !!readonly;
		},
		get isRequired() {
			return !!(required || field?.required);
		},
		get isInvalid() {
			return !!(invalid || field?.invalid);
		},
		get focusedIndex() {
			return focusedIndex;
		},
		get isFocusVisible() {
			return focusVisible;
		},
		get ariaDescribedBy() {
			return field ? field.describe(ariaDescribedBy) : ariaDescribedBy;
		},
		registerLabel(id) {
			labelId = id;
			return () => {
				if (labelId === id) labelId = null;
			};
		},
		registerCell(options) {
			let index = options.index;
			if (index === undefined) {
				index = 0;
				while (cells.has(index)) index += 1;
			}
			cells.set(index, { inputRef: options.inputRef });
			const registeredIndex = index;
			return {
				index: registeredIndex,
				unregister: () => {
					if (cells.get(registeredIndex)?.inputRef === options.inputRef) {
						cells.delete(registeredIndex);
					}
				}
			};
		},
		getCellId(index) {
			return `${rootId}-cell-${index}`;
		},
		getCellCharacter(index) {
			return currentValue()[index] ?? '';
		},
		getCellLabel(index) {
			const key = type() === 'numeric' ? PIN_INPUT_DIGIT_LABEL : PIN_INPUT_CHARACTER_LABEL;
			return localize(readLocale(), key, {
				index: index + 1,
				count: resolvedLength()
			});
		},
		insertText,
		deleteCharacter,
		clear,
		focusCell,
		setCellFocus(index, focused) {
			if (focused) {
				focusedIndex = index;
			} else if (focusedIndex === index) {
				focusedIndex = null;
				focusVisible = false;
			}
		},
		setFocusVisible(visible) {
			focusVisible = visible;
		}
	};

	setPinInputContext(pinInputContext);
	field?.track(currentValue);
	context = pinInputContext;

	// The template reads these as properties: Svelte memoizes a call in the template with a
	// derived of its own, one more per instance.
	const view = {
		get given() {
			return ariaLabelledBy ?? (ariaLabel ? undefined : field?.labelledBy);
		},
		get labelledBy() {
			return this.given ?? labelId ?? undefined;
		},
		get label() {
			if (this.given ?? labelId) return undefined;
			return ariaLabel ?? (otp ? localize(readLocale(), PIN_INPUT_LABEL) : undefined);
		},
		get complete() {
			return currentValue().length === resolvedLength() || undefined;
		}
	};

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? rootClient : rootServer;
</script>

{#snippet rootClient()}
	<div
		id={host.sync ?? rootId}
		role="group"
		aria-labelledby={view.labelledBy}
		aria-label={view.label}
		aria-describedby={pinInputContext.ariaDescribedBy}
		aria-disabled={pinInputContext.isDisabled || undefined}
		data-pin-input-root="true"
		data-complete={view.complete}
		data-disabled={pinInputContext.isDisabled || undefined}
		data-readonly={readonly || undefined}
		data-required={pinInputContext.isRequired || undefined}
		data-invalid={pinInputContext.isInvalid || undefined}
		data-focus-within={focusedIndex !== null || undefined}
		data-focus-visible={(focusedIndex !== null && focusVisible) || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet rootServer()}
	<!-- The label comes after the root: the root gives the id that the label takes. -->
	<div
		{...restProps}
		id={rootId}
		role="group"
		aria-labelledby={view.given ?? (ariaLabel ? undefined : `${rootId}-label`)}
		aria-label={view.label}
		aria-describedby={pinInputContext.ariaDescribedBy}
		aria-disabled={pinInputContext.isDisabled || undefined}
		data-pin-input-root="true"
		data-complete={view.complete}
		data-disabled={pinInputContext.isDisabled || undefined}
		data-readonly={readonly || undefined}
		data-required={pinInputContext.isRequired || undefined}
		data-invalid={pinInputContext.isInvalid || undefined}
	>
		<!-- Without a block, which would leave its markers after the children: the client drops
		     the input when there is no `name`. -->
		{@render children?.()}<input
			type="hidden"
			name={name ?? field?.name}
			{form}
			disabled={pinInputContext.isDisabled}
			value={pinInputContext.value}
			data-pin-input-value="true"
		/>
	</div>
{/snippet}

{@render render()}
