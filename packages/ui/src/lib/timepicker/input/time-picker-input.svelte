<script lang="ts">
	import type { Snippet } from 'svelte';
	import { reverseSegmentRow } from '../../internal/segment-direction.svelte.js';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useTimePickerContext, type TimePickerSegmentPart } from '../root/context.js';
	import TimePickerSegment from '../segment/time-picker-segment.svelte';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { isClosingRefusalMessage, placeRefusalMessage } from '../../primitives/refused-submit.js';
	import { openOnTouch } from '../../internal/open-on-touch.js';

	import { composeEventHandlers } from '../internal/strict-props.js';

	type TimePickerInputProps = Omit<
		HTMLAttributes<HTMLDivElement>,
		'children' | 'class' | 'id' | 'role' | 'tabindex' | 'aria-invalid'
	> & {
		/**
		 * The id of the hidden proxy input. A `<label for>` points to it, and the segmented group
		 * then takes a derived id.
		 */
		id?: string;
		/**
		 * Name of the hidden proxy input for form submission. The proxy shows only the committed
		 * value. It does not support autofill: it renders with `autocomplete="off"`, thus browsers
		 * and password managers do not write into it. The user gives the time through the editable
		 * segments.
		 */
		name?: string;
		children?: Snippet<[TimePickerSegmentPart]>;
		class?: string;
		'aria-label'?: string;
		/**
		 * Marks the input as invalid. The group is also invalid while a segment draft is not
		 * committable.
		 */
		'aria-invalid'?: HTMLAttributes<HTMLDivElement>['aria-invalid'];
	};

	let {
		id,
		name,
		children,
		class: className = '',
		'aria-label': ariaLabel,
		'aria-invalid': ariaInvalid,
		onmousedown: onMouseDownExternal,
		onfocus: onFocusExternal,
		onblur: onBlurExternal,
		onkeydown: onKeydownExternal,
		...restProps
	}: TimePickerInputProps = $props();

	let groupRef: HTMLDivElement | null = $state(null);

	const timePicker = useTimePickerContext();

	// The popover hangs from the whole input, not from the small trigger button.
	$effect(() => {
		const element = groupRef;
		if (!element) return;
		timePicker.setInputRef(element);
		return () => {
			if (timePicker.inputRef === element) timePicker.setInputRef(null);
		};
	});
	$effect(() => {
		if (!groupRef || !timePicker.opensOnTouch) return;
		return openOnTouch(groupRef, (event) => timePicker.openPopover('trigger-press', event));
	});
	const segments = $derived(timePicker.getSegments());
	const rowStyle = reverseSegmentRow(() => groupRef);
	// With an `id` the group keeps a derived one: the id itself belongs to the proxy input, so
	// a `<label for>` points at something focusable. Mirrors `DatePicker.Input`.
	const field = timePicker.field;
	const formName = $derived(name ?? field?.name);
	// svelte-ignore state_referenced_locally
	const attributes = field?.named(restProps) ?? restProps;
	const groupId = $derived(field && !id ? field.id : id ? `${id}-group` : `${timePicker.id}-input`);
	const proxyValue = $derived(timePicker.value ?? '');
	// Invalid is either half: the consumer's (a form rule) or an uncommittable segment draft.
	const isInvalid = $derived(
		field?.invalid || ariaInvalid === true || ariaInvalid === 'true' || timePicker.isInvalidDraft
	);
	const shouldRenderProxyInput = $derived(Boolean(id || formName || timePicker.isRequired));
	const proxyInputStyle =
		'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';

	function handleProxyFocus(event: FocusEvent) {
		if (isClosingRefusalMessage()) return;
		if (timePicker.isDisabled) {
			(event.currentTarget as HTMLElement | null)?.blur();
			timePicker.syncFocusWithin();
			timePicker.setFocusVisible(false);
			return;
		}
		if (groupRef) placeRefusalMessage(event.currentTarget as HTMLInputElement, groupRef);
		timePicker.setFocusVisible(shouldShowFocusVisible(event.currentTarget as HTMLElement));
		timePicker.focusNextPlaceholderOrLastSegment();
	}

	function handleMouseDown(event: MouseEvent) {
		if (timePicker.isDisabled) return;
		trackInteractionModality(event, event.currentTarget as HTMLElement);
		timePicker.setFocusVisible(false);

		const target = event.target as HTMLElement | null;
		if (target?.closest('[data-time-picker-segment="true"]')) {
			return;
		}

		event.preventDefault();
		timePicker.focusNextPlaceholderOrLastSegment();
	}

	function handleFocus(event: FocusEvent) {
		if (timePicker.isDisabled) return;
		timePicker.syncFocusWithin();
		timePicker.setFocusVisible(shouldShowFocusVisible(event.target as HTMLElement | null));
		// Focus arriving FROM a segment (Shift+Tab moving backwards) must not be
		// recaptured — redirecting here trapped keyboard users inside the group.
		const related = event.relatedTarget as Node | null;
		const group = event.currentTarget as HTMLElement | null;
		if (related && group && group.contains(related)) {
			return;
		}
		// Keyboard entry (Tab) and programmatic focus land on the first segment, as in the
		// RAC and Bits date fields. A click on the empty area goes through handleMouseDown.
		timePicker.focusFirstSegment();
	}

	function handleBlur() {
		queueMicrotask(() => {
			timePicker.syncFocusWithin();
		});
	}

	function handleKeydown(event: KeyboardEvent) {
		if (timePicker.isDisabled) return;
		if (event.key !== 'Enter' && event.key !== ' ') return;
		// Keys bubbling up from a segment already got handled (or deliberately
		// ignored) there — re-focusing another segment on Space/Enter inside a
		// spinbutton was surprising and non-standard.
		if (event.defaultPrevented) return;
		if ((event.target as HTMLElement | null)?.closest('[data-time-picker-segment="true"]')) return;
		trackInteractionModality(event, event.currentTarget as HTMLElement);
		timePicker.setFocusVisible(true);
		event.preventDefault();
		timePicker.focusNextPlaceholderOrLastSegment();
	}
	// A required input cannot be `readonly`: the browser does not validate it then. A text that a
	// password manager writes goes away here.
	function handleProxyInput(event: Event) {
		event.stopPropagation();
		(event.currentTarget as HTMLInputElement).value = proxyValue;
	}
</script>

{#if shouldRenderProxyInput}
	<!--
		A focusable stand-in for the segmented group: it carries the `id` a `<label for>` points
		at and the `name` a native form submit reads, and hands focus straight to the segments.
	-->
	<input
		{id}
		name={formName}
		value={proxyValue}
		readonly={!timePicker.isRequired || timePicker.isReadOnly}
		required={timePicker.isRequired}
		tabindex="-1"
		autocomplete="off"
		disabled={timePicker.isDisabled || undefined}
		aria-hidden="true"
		aria-invalid={ariaInvalid}
		style={proxyInputStyle}
		onfocus={handleProxyFocus}
		oninput={handleProxyInput}
	/>
{/if}

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_role_supports_aria_props -->
<div
	bind:this={groupRef}
	id={groupId}
	class={className}
	{...attributes}
	style={rowStyle(attributes.style)}
	role="group"
	aria-label={ariaLabel}
	aria-labelledby={attributes['aria-labelledby'] ?? (ariaLabel ? undefined : field?.labelledBy)}
	aria-invalid={isInvalid || undefined}
	tabindex={timePicker.isDisabled || timePicker.focusWithin ? -1 : 0}
	data-disabled={timePicker.isDisabled || undefined}
	data-readonly={timePicker.isReadOnly || undefined}
	data-open={timePicker.open || undefined}
	data-focus-visible={timePicker.focusVisible || undefined}
	data-focus-within={timePicker.focusWithin || undefined}
	data-invalid={isInvalid || undefined}
	onmousedown={composeEventHandlers(handleMouseDown, onMouseDownExternal ?? undefined)}
	onfocus={composeEventHandlers(handleFocus, onFocusExternal ?? undefined)}
	onblur={composeEventHandlers(handleBlur, onBlurExternal ?? undefined)}
	onkeydown={composeEventHandlers(handleKeydown, onKeydownExternal ?? undefined, {
		skipExternalOnDefaultPrevented: true
	})}
>
	{#each segments as segment, index (segment.type === 'literal' ? `literal-${index}` : segment.type)}
		{#if children}
			{@render children(segment)}
		{:else}
			<TimePickerSegment {segment} />
		{/if}
	{/each}
</div>
