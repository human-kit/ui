<script lang="ts" module>
	// The attributes that the root renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-select',
		'data-state',
		'data-disabled',
		'data-readonly',
		'data-required',
		'data-invalid',
		'data-focus-within',
		'data-focus-visible'
	]);
</script>

<script lang="ts" generics="T extends object = object, M extends 'single' | 'multiple' = 'single'">
	import { IdRegistry } from '../../primitives/register-at-setup.svelte.js';
	import { untrack } from 'svelte';
	import { onFormReset } from '../../primitives/form-reset.js';
	import { closeRefusalMessageLater } from '../../primitives/refused-submit.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import { VersionedMap, VersionedSet } from '../../primitives/versioned-collections.svelte.js';
	import type { ListBoxContext } from '../../listbox/root/context.js';
	import { browser, dev } from '../../internal/environment.js';
	import { SELECT_PLACEHOLDER, localize } from '../../internal/localized-strings.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { takeField } from '../../primitives/field-context.js';
	import {
		focusWithModality,
		getInteractionModality,
		type InputModality
	} from '../../primitives/input-modality.js';
	import type { SelectChange, SelectRootProps } from '../types.js';
	import {
		readSelectItemKey,
		readSelectItemText,
		setSelectContext,
		type SelectChangeReason,
		type SelectCloseReason,
		type SelectContext,
		type SelectOpenChangeDetails,
		type SelectOpenFocusIntent,
		type SelectOpenReason,
		type SelectKey
	} from './context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { sameContent } from '../../primitives/same-content.js';

	const generatedId = $props.id();

	let {
		id: idProp,
		value: valueProp = $bindable(),
		defaultValue,
		controlledValue = false,
		onChange,
		open: openProp = $bindable(),
		defaultOpen = false,
		controlledOpen = false,
		onOpenChange,
		selectionMode: modeProp,
		closeOnSelect,
		disabledKeys,
		loop = false,
		disabled: disabledProp = false,
		readonly = false,
		required: requiredProp = false,
		invalid: invalidProp = false,
		name: nameProp,
		form,
		autocomplete,
		items,
		placeholder,
		'aria-label': ariaLabel,
		'aria-labelledby': labelledByProp,
		'aria-describedby': describedByProp,
		children,
		class: className = '',
		element = $bindable(),
		context = $bindable(),
		...restProps
	}: SelectRootProps<T, M> = $props();

	const selectionMode: 'single' | 'multiple' = $derived(modeProp ?? 'single');

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next),
		sameContent
	);
	const keptOpen = keptProp(
		() => [restProps.valueOf(), restProps],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	const localeContext = getLocaleContext();
	const localeStore = localeContext?.locale;

	const instanceId = untrack(() => idProp) ?? generatedId;
	const field = takeField();
	const triggerId = field?.id ?? `select-trigger-${instanceId}`;
	const disabled = $derived(disabledProp || !!field?.disabled);
	const required = $derived(requiredProp || !!field?.required);
	const invalid = $derived(invalidProp || !!field?.invalid);
	const name = $derived(nameProp ?? field?.name);
	const ariaLabelledBy = $derived(labelledByProp ?? (ariaLabel ? undefined : field?.labelledBy));
	const ariaDescribedBy = $derived(field ? field.describe(describedByProp) : describedByProp);
	const listboxId = `select-listbox-${instanceId}`;

	let rootRef: HTMLDivElement | null = $state(null);
	let triggerRef: HTMLElement | null = $state(null);
	let listboxRef: HTMLElement | null = $state(null);
	let listboxCtx: ListBoxContext | null = $state(null);
	let valueId: string | null = $state(null);
	// The label parts register their ids here (see `registerAtSetup`).
	const labels = new IdRegistry();
	let focusWithin = $state(false);
	let focusVisible = $state(false);

	// The text of every option that was ever in the DOM. A closed popover has no options in
	// it, and the trigger still has to show what is selected.
	const itemLabels = new VersionedMap<SelectKey, string>();
	const resolvedDisabledKeys = new VersionedSet<SelectKey>();

	// The props of the consumer go to the element by hand instead of with a spread (see
	// `syncRest`), from the effect that hands the element over.
	const rest: RestOwner = { rest: null };
	$effect(() => {
		element = rootRef;
		if (rootRef) syncRest(rest, rootRef, restProps, OWN_PROPS);
	});

	// The setter of `bind:this`: an element that goes away takes what was applied with it.
	function bindRoot(node: HTMLDivElement | null) {
		rootRef = node;
		if (node) onFormReset(node, reset);
		else stopRest(rest);
	}

	$effect(() => {
		const keys = disabledKeys ? Array.from(disabledKeys) : [];
		untrack(() => {
			resolvedDisabledKeys.clear();
			for (const key of keys) resolvedDisabledKeys.add(key);
		});
	});

	const effectiveCloseOnSelect = $derived(closeOnSelect ?? selectionMode === 'single');
	const resolvedPlaceholder = $derived(placeholder ?? localize($localeStore, SELECT_PLACEHOLDER));

	// Read one time: the component writes the value back, thus a check that follows the value
	// would report the echo of its own write.
	if (dev && untrack(() => keptValue.value !== undefined && defaultValue !== undefined)) {
		console.warn(
			'[Select]: Both "value" and "defaultValue" are provided. ' +
				'Use "value" for controlled mode or "defaultValue" for uncontrolled mode, not both.'
		);
	}

	// --- Selection ---------------------------------------------------------------------------

	function parseSelection(val: SelectKey | null | SelectKey[] | undefined): Set<SelectKey> {
		if (val == null) return new Set();
		if (Array.isArray(val)) return new Set(val);
		return new Set([val]);
	}

	function toExternalValue(keys: Set<SelectKey>): SelectChange<M> {
		const [first] = keys;
		// The mode decides the shape, and `M` is the mode.
		return (selectionMode === 'single' ? (first ?? null) : Array.from(keys)) as SelectChange<M>;
	}

	let selectedInternal = $state<Set<SelectKey>>(parseSelection(untrack(() => defaultValue)));
	const initialSelection = untrack(() =>
		parseSelection(keptValue.value === undefined ? defaultValue : keptValue.value)
	);

	// Controlled-ness is opt-in, not inferred: `bind:value` and `value={...}` are the same thing
	// at runtime. The prop wins whenever it is supplied, and the internal state carries only the
	// fully uncontrolled case.
	const currentSelection = $derived(
		controlledValue || keptValue.value !== undefined
			? parseSelection(keptValue.value)
			: selectedInternal
	);

	// A `bind:value` that starts undefined gets the selection at mount, thus the parent reads
	// the default without a first change: `null` in the single mode, `[]` in the multiple mode.
	$effect(() => {
		if (controlledValue) return;
		untrack(() => {
			if (keptValue.value === undefined) keptValue.value = toExternalValue(selectedInternal);
		});
	});

	function getItemKey(item: T): SelectKey | undefined {
		return readSelectItemKey(item);
	}

	function getItemText(item: T): string | undefined {
		return readSelectItemText(item);
	}

	const orderedKeys = $derived(
		(items ?? [])
			.map((item) => getItemKey(item))
			.filter((key): key is SelectKey => key !== undefined)
	);

	function getLabel(key: SelectKey): string {
		const registered = itemLabels.get(key);
		if (registered) return registered;
		const item = items?.find((candidate) => getItemKey(candidate) === key);
		const text = item ? getItemText(item) : undefined;
		return text ?? String(key);
	}

	function applySelection(keys: Set<SelectKey>) {
		if (!controlledValue) {
			selectedInternal = keys;
			keptValue.value = toExternalValue(keys);
		}
		onChange?.(toExternalValue(keys));
	}

	function sameSelection(a: Set<SelectKey>, b: Set<SelectKey>) {
		if (a.size !== b.size) return false;
		for (const key of a) if (!b.has(key)) return false;
		return true;
	}

	function reset() {
		if (!sameSelection(initialSelection, currentSelection)) applySelection(initialSelection);
	}

	function commitSelection(keys: Set<SelectKey>) {
		if (disabled || readonly) return;
		// The modality is read before the close moves the focus: a pointer selection returns
		// the focus to the trigger without a ring, a keyboard selection with one.
		const modality = getInteractionModality();
		const changed = !sameSelection(keys, currentSelection);
		if (changed) {
			applySelection(keys);
		}
		// A second press on the selected option changes nothing, and the popover closes the
		// same as a native select does.
		if (effectiveCloseOnSelect && currentIsOpen) {
			closePopover('item-select', undefined, modality);
		}
	}

	// --- Open state --------------------------------------------------------------------------

	let isOpenInternal = $state(untrack(() => defaultOpen));
	const currentIsOpen = $derived(
		controlledOpen ? Boolean(keptOpen.value) : (keptOpen.value ?? isOpenInternal)
	);

	let openFocusIntent: SelectOpenFocusIntent = 'selected';
	let pendingTypeahead: string | null = null;

	function createDetails(reason: SelectChangeReason, event?: Event): SelectOpenChangeDetails {
		let canceled = false;
		return {
			reason,
			event,
			cancel: () => {
				canceled = true;
			},
			get isCanceled() {
				return canceled;
			}
		};
	}

	function setOpen(next: boolean, reason: SelectChangeReason, event?: Event): boolean {
		if (next === currentIsOpen) return false;
		const details = createDetails(reason, event);
		onOpenChange?.(next, details);
		if (details.isCanceled) return false;
		if (!controlledOpen) {
			isOpenInternal = next;
			keptOpen.value = next;
		}
		return true;
	}

	function openPopover(
		reason: SelectOpenReason = 'imperative-action',
		event?: Event,
		focus: SelectOpenFocusIntent = 'selected'
	) {
		if (disabled || readonly) return;
		openFocusIntent = focus;
		setOpen(true, reason, event);
	}

	const TRIGGER_REFOCUS_REASONS: ReadonlySet<SelectCloseReason> = new Set([
		'escape-key',
		'item-select',
		'imperative-action'
	]);

	function focusIsInList() {
		const active = document.activeElement;
		return !!listboxRef && !!active && (active === listboxRef || listboxRef.contains(active));
	}

	function closePopover(
		reason: SelectCloseReason = 'imperative-action',
		event?: Event,
		modality?: InputModality
	): boolean {
		if (!currentIsOpen) return false;
		const wasInList = focusIsInList();
		if (!setOpen(false, reason, event)) return false;
		pendingTypeahead = null;
		if (!triggerRef) return true;
		const trigger = triggerRef;
		// The focus goes back to the trigger only after a deliberate close. After a scroll or a
		// Tab it stays where the user put it, and after an outside press `Popover.Root` returns
		// it only when the press left it on nothing. Here it moves before the list leaves the
		// DOM, thus the focus never falls on the body in between.
		// Safari gives no focus to a button that the user presses: after a press of the trigger, the
		// focus is on the body, and the keys do nothing.
		const returns =
			reason === 'trigger-press'
				? document.activeElement !== trigger
				: wasInList && TRIGGER_REFOCUS_REASONS.has(reason);
		if (!returns) return true;
		const closeModality =
			modality ??
			(reason === 'escape-key' || event instanceof KeyboardEvent
				? 'keyboard'
				: event instanceof MouseEvent
					? 'pointer'
					: 'virtual');
		focusWithModality(trigger, closeModality);
		return true;
	}

	// A printable character on the closed trigger opens the list, and the list searches with
	// it. This is what the APG select-only combobox does.
	function openWithTypeahead(char: string, event?: Event) {
		if (disabled || readonly) return;
		pendingTypeahead = char;
		openPopover('trigger-press', event, 'selected');
	}

	function togglePopover(reason: SelectOpenReason = 'trigger-press', event?: Event) {
		if (currentIsOpen) {
			closePopover('trigger-press', event);
		} else {
			// A press highlights no option when there is no selection, as a menu does.
			openPopover(reason, event, 'pointer');
		}
	}

	// --- Focus state -------------------------------------------------------------------------

	function setFocusWithin(within: boolean) {
		focusWithin = within;
		if (!within) focusVisible = false;
	}

	function setFocusVisible(visible: boolean) {
		focusVisible = visible && focusWithin;
	}

	// --- Hidden form control -----------------------------------------------------------------

	// Every item goes into the native control only up to this many, so the autofill can pick
	// any of them. Past it, the DOM cost of the options is not worth it, and the control carries
	// only the selection.
	const NATIVE_OPTIONS_LIMIT = 300;

	const formOptions = $derived.by(() => {
		if (items && items.length > 0 && items.length <= NATIVE_OPTIONS_LIMIT) {
			return orderedKeys.map((key) => ({ key, label: getLabel(key) }));
		}
		return Array.from(currentSelection).map((key) => ({ key, label: getLabel(key) }));
	});

	// Svelte writes the attribute of each option. Firefox stops following the attribute of an option
	// that it deselected itself, thus the third choice of a user sent an empty value.
	$effect(() => {
		void [formOptions, currentSelection];
		const options = rootRef?.querySelectorAll<HTMLOptionElement>('[data-select-hidden] option');
		for (const option of options ?? []) option.selected = option.defaultSelected;
	});

	// The browser autofill writes to the native control. That value has to reach the
	// component, or the form sends one thing and the trigger shows another.
	function handleNativeChange(event: Event) {
		const select = event.currentTarget as HTMLSelectElement;
		const keys = Array.from(select.selectedOptions)
			.map((option) => option.value)
			.filter((raw) => raw !== '')
			.map((raw) => {
				const known = orderedKeys.find((key) => String(key) === raw);
				return known ?? raw;
			});
		if (disabled || readonly) return;
		applySelection(new Set(keys));
	}

	// A form that reports its validity focuses the first invalid control. The native select
	// is that control, and it is not the one the user can operate.
	function handleNativeFocus(event: FocusEvent) {
		closeRefusalMessageLater(event.currentTarget as HTMLSelectElement);
		triggerRef?.focus();
	}

	const ctx: SelectContext = {
		get instanceId() {
			return instanceId;
		},
		get triggerId() {
			return triggerId;
		},
		get listboxId() {
			return listboxId;
		},
		get valueId() {
			return valueId;
		},
		get labelId() {
			return labels.last ?? null;
		},
		get isOpen() {
			return currentIsOpen;
		},
		get selectedKeys() {
			return currentSelection;
		},
		get selectionMode() {
			return selectionMode;
		},
		get isDisabled() {
			return disabled;
		},
		get isReadOnly() {
			return readonly;
		},
		get isRequired() {
			return required;
		},
		get isInvalid() {
			return invalid;
		},
		get name() {
			return name;
		},
		get disabledKeys() {
			return resolvedDisabledKeys;
		},
		get loop() {
			return loop;
		},
		get triggerRef() {
			return triggerRef;
		},
		get listboxRef() {
			return listboxRef;
		},
		get listboxCtx() {
			return listboxCtx;
		},
		get orderedKeys() {
			return orderedKeys;
		},
		get placeholder() {
			return resolvedPlaceholder;
		},
		get ariaLabel() {
			return ariaLabel;
		},
		get ariaLabelledBy() {
			return ariaLabelledBy;
		},
		get ariaDescribedBy() {
			return ariaDescribedBy;
		},
		get isFocusWithin() {
			return focusWithin;
		},
		get isFocusVisible() {
			return focusVisible;
		},
		getLabel,
		setTriggerRef: (el) => {
			triggerRef = el;
		},
		setListboxRef: (el) => {
			listboxRef = el;
		},
		setListboxCtx: (next) => {
			listboxCtx = next;
		},
		registerValue: (id) => {
			valueId = id;
			return () => {
				if (valueId === id) valueId = null;
			};
		},
		registerLabel: labels.register,
		registerItemLabel: (key, label) => {
			if (label) itemLabels.set(key, label);
		},
		open: openPopover,
		close: closePopover,
		toggle: togglePopover,
		openWithTypeahead,
		commitSelection,
		consumeOpenFocus: () => {
			const intent = openFocusIntent;
			openFocusIntent = 'selected';
			return intent;
		},
		consumePendingTypeahead: () => {
			const char = pendingTypeahead;
			pendingTypeahead = null;
			return char;
		},
		setFocusWithin,
		setFocusVisible
	};

	setSelectContext(ctx);
	field?.track(() => toExternalValue(currentSelection));
	context = ctx;

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? rootClient : rootServer;
</script>

{#snippet rootClient()}
	<div
		bind:this={() => rootRef, bindRoot}
		class={className}
		data-select
		data-state={currentIsOpen ? 'open' : 'closed'}
		data-disabled={disabled || undefined}
		data-readonly={readonly || undefined}
		data-required={required || undefined}
		data-invalid={invalid || undefined}
		data-focus-within={focusWithin || undefined}
		data-focus-visible={focusVisible || undefined}
	>
		{@render content()}
	</div>
{/snippet}

{#snippet rootServer()}
	<div
		{...restProps}
		class={className}
		data-select
		data-state={currentIsOpen ? 'open' : 'closed'}
		data-disabled={disabled || undefined}
		data-readonly={readonly || undefined}
		data-required={required || undefined}
		data-invalid={invalid || undefined}
		data-focus-within={focusWithin || undefined}
		data-focus-visible={focusVisible || undefined}
	>
		{@render content()}
	</div>
{/snippet}

<!-- The children and the native control, in the root element of the client or of the server. -->
{#snippet content()}
	{#if children}
		{@render children()}
	{/if}
	<!-- The native control that a form sends, and that the browser autofill writes to. It is
	     out of the tab order and out of the accessibility tree: the trigger is the control the
	     user operates, and this one must not be announced a second time. -->
	<div
		aria-hidden="true"
		data-select-hidden
		style="position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap;"
	>
		<!-- Two elements rather than one with a dynamic `multiple`: the attribute has to be on
		     the element before its options are, or the browser keeps only the last selected one. -->
		{#if selectionMode === 'multiple'}
			<select
				multiple
				tabindex="-1"
				{name}
				{form}
				{autocomplete}
				{required}
				{disabled}
				onchange={handleNativeChange}
				onfocus={handleNativeFocus}
			>
				{#each formOptions as option (option.key)}
					<option value={String(option.key)} selected={currentSelection.has(option.key)}>
						{option.label}
					</option>
				{/each}
			</select>
		{:else}
			<select
				tabindex="-1"
				{name}
				{form}
				{autocomplete}
				{required}
				{disabled}
				onchange={handleNativeChange}
				onfocus={handleNativeFocus}
			>
				<!-- The empty option is what makes `required` fail while nothing is selected. -->
				<option value="" selected={currentSelection.size === 0}></option>
				{#each formOptions as option (option.key)}
					<option value={String(option.key)} selected={currentSelection.has(option.key)}>
						{option.label}
					</option>
				{/each}
			</select>
		{/if}
	</div>
{/snippet}

{@render render()}
