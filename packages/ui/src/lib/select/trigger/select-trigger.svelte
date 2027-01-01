<script lang="ts" module>
	import { BUTTON_EVENT_PROPS } from '../../primitives/button-interaction.svelte.js';

	// The attributes and handlers that the trigger renders itself: a prop of the same name does
	// not replace them. The handlers of the consumer that the trigger takes over are called by
	// `forwardButtonEvent`.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		...BUTTON_EVENT_PROPS,
		'id',
		'type',
		'role',
		'disabled',
		'aria-haspopup',
		'aria-expanded',
		'aria-controls',
		'aria-label',
		'aria-labelledby',
		'aria-describedby',
		'aria-required',
		'aria-readonly',
		'aria-invalid',
		'data-select-trigger',
		'data-state',
		'data-placeholder',
		'data-readonly',
		'data-required',
		'data-invalid',
		'data-button-root',
		'data-disabled',
		'data-hovered',
		'data-pressed',
		'data-focused',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { watchFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { useSelectContext } from '../root/context.js';
	import type { SelectTriggerProps, SelectTriggerRenderState } from '../types.js';
	import { isComposingKey } from '../../internal/composition.js';

	/**
	 * Select.Trigger — the button that opens the list and shows the value.
	 *
	 * It carries `role="combobox"` with `aria-haspopup="listbox"`, the same as a native select
	 * in the accessibility tree. Its name comes from `Select.Label`
	 * and from `Select.Value` together, thus a screen reader announces the field and the
	 * selection in one go.
	 */
	let {
		children,
		class: className = '',
		element = $bindable(),
		onclick: onClickExternal,
		onkeydown: onKeyDownExternal,
		onfocus: onFocusExternal,
		onblur: onBlurExternal,
		...restProps
	}: SelectTriggerProps = $props();

	const ctx = useSelectContext('Select.Trigger');

	let buttonRef: HTMLButtonElement | null = $state(null);
	let focused = $state(false);

	// The ring must come back when a key press follows a pointer press, and only the modality
	// changes there: no focus event fires to re-read it.
	watchFocusVisible({
		isFocused: () => focused,
		element: () => buttonRef,
		set: (visible) => ctx.setFocusVisible(visible)
	});

	const hasSelection = $derived(ctx.selectedKeys.size > 0);

	// The element, set by `hostContent` before the template effect runs: `sync` applies the
	// props of the consumer by hand instead of with a spread (see `syncRest`). It is also the
	// render state that the children get, read through getters.
	let node: HTMLButtonElement | null = null;
	const host: ContentHost & RestOwner & SelectTriggerRenderState & { readonly sync: undefined } = {
		rest: null,
		get content() {
			return children as ContentHost['content'];
		},
		connect(element) {
			node = element as HTMLButtonElement | null;
			buttonRef = node;
			// Gone for good, unless the same effect renders a new snippet right away.
			if (!node && host.rest) queueMicrotask(() => node || stopRest(host));
		},
		get sync() {
			if (node) syncRest(host, node, restProps, OWN_PROPS);
			return undefined;
		},
		get open() {
			return ctx.isOpen;
		},
		get placeholder() {
			return !hasSelection;
		},
		get disabled() {
			return ctx.isDisabled;
		}
	};

	// The name is the label and the value, in that order: "Fruit, Apple". A caller's
	// `aria-labelledby` replaces the label. A caller's `aria-label` sits on this element, and the
	// list names the trigger itself, so the algorithm reads that text for it. Without any
	// label, the content of the button is the name, and `Select.Value` is in it.
	const labelSource = $derived(
		ctx.ariaLabelledBy ?? ctx.labelId ?? (ctx.ariaLabel ? ctx.triggerId : null)
	);
	const ariaLabelledBy = $derived(
		labelSource ? `${labelSource} ${ctx.valueId ?? ctx.triggerId}` : undefined
	);

	$effect(() => {
		const node = buttonRef;
		element = node;
		if (node) {
			untrack(() => ctx.setTriggerRef(node));
		}
		return () => {
			untrack(() => {
				if (node && ctx.triggerRef === node) {
					ctx.setTriggerRef(null);
				}
			});
		};
	});

	function isPrintableKey(event: KeyboardEvent) {
		return (
			event.key.length === 1 &&
			event.key !== ' ' &&
			!event.ctrlKey &&
			!event.metaKey &&
			!event.altKey
		);
	}

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onClickExternal?.(event);
		if (event.defaultPrevented) return;
		if (ctx.isDisabled || ctx.isReadOnly) return;
		ctx.toggle('trigger-press', event);
	}

	function handleKeyDown(
		event: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		onKeyDownExternal?.(event);
		if (event.defaultPrevented) return;
		if (ctx.isDisabled) return;
		if (isComposingKey(event)) return;
		trackInteractionModality(event, buttonRef);
		if (ctx.isReadOnly || ctx.isOpen) return;

		// The APG select-only combobox: every one of these opens the list, and the focus goes
		// to the selection, or to the first or the last option when there is none. Enter and
		// Space are handled here, and not through the click of the button, so the list is
		// open before the key comes up and the option under the focus does not take it.
		switch (event.key) {
			case 'ArrowDown':
			case 'Enter':
			case ' ':
				event.preventDefault();
				ctx.open('trigger-press', event, 'selected');
				return;
			case 'ArrowUp':
				event.preventDefault();
				ctx.open('trigger-press', event, hasSelection ? 'selected' : 'last');
				return;
			case 'Home':
				event.preventDefault();
				ctx.open('trigger-press', event, 'first');
				return;
			case 'End':
				event.preventDefault();
				ctx.open('trigger-press', event, 'last');
				return;
		}

		if (isPrintableKey(event)) {
			event.preventDefault();
			ctx.openWithTypeahead(event.key, event);
		}
	}

	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		focused = true;
		ctx.setFocusWithin(true);
		ctx.setFocusVisible(shouldShowFocusVisible(buttonRef));
		onFocusExternal?.(event);
	}

	function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		focused = false;
		// The list takes the focus while the popover is open, and that is still inside the
		// select. The check waits for the new focus to land.
		queueMicrotask(() => {
			const active = document.activeElement;
			const inTrigger = !!buttonRef && (active === buttonRef || buttonRef.contains(active));
			const inList =
				!!ctx.listboxRef && (active === ctx.listboxRef || ctx.listboxRef.contains(active));
			if (!inTrigger && !inList) {
				ctx.setFocusWithin(false);
			}
		});
		onBlurExternal?.(event);
	}

	// The hover, press and focus state that `ButtonRoot` painted, without its component, its
	// effects and its live region: the trigger is never pending. The handlers of the trigger run
	// after it, as they did after those of `ButtonRoot`.
	const interaction = new ButtonInteraction();

	function handleEvent(event: Event) {
		interaction.update(event, () => ctx.isDisabled);
		switch (event.type) {
			case 'click':
				if (!event.defaultPrevented) {
					handleClick(event as MouseEvent & { currentTarget: EventTarget & HTMLButtonElement });
				}
				return;
			case 'keydown':
				if (!event.defaultPrevented) {
					handleKeyDown(
						event as KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }
					);
				}
				return;
		}
		forwardButtonEvent(restProps, event);
	}

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? triggerClient : triggerServer;
</script>

{#snippet triggerClient()}
	<button
		id={host.sync ?? ctx.triggerId}
		class={className}
		type="button"
		role="combobox"
		disabled={ctx.isDisabled}
		aria-haspopup="listbox"
		aria-expanded={ctx.isOpen}
		aria-controls={ctx.isOpen ? ctx.listboxId : undefined}
		aria-label={ctx.ariaLabel}
		aria-labelledby={ariaLabelledBy}
		aria-describedby={ctx.ariaDescribedBy}
		aria-required={ctx.isRequired || undefined}
		aria-readonly={ctx.isReadOnly || undefined}
		aria-invalid={ctx.isInvalid || undefined}
		data-select-trigger="true"
		data-state={ctx.isOpen ? 'open' : 'closed'}
		data-placeholder={hasSelection ? undefined : 'true'}
		data-readonly={ctx.isReadOnly || undefined}
		data-required={ctx.isRequired || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-button-root="true"
		data-disabled={ctx.isDisabled || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !ctx.isDisabled) || undefined}
		data-pressed={ctx.isOpen ||
			((interaction.flags & PRESSED) !== 0 && !ctx.isDisabled) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !ctx.isDisabled) || undefined}
		onfocus={handleFocus}
		onblur={handleBlur}
		onclick={handleEvent}
		onkeydown={handleEvent}
		onkeyup={handleEvent}
		onpointerdown={handleEvent}
		onpointerup={handleEvent}
		onpointerover={handleEvent}
		onpointerout={handleEvent}
		onmousedown={handleEvent}
		onmouseup={handleEvent}
		onfocusin={handleEvent}
		onfocusout={handleEvent}
	>
		{@render hostContent(host)}
	</button>
{/snippet}

{#snippet triggerServer()}
	<button
		{...restProps}
		id={ctx.triggerId}
		class={className}
		type="button"
		role="combobox"
		disabled={ctx.isDisabled}
		aria-haspopup="listbox"
		aria-expanded={ctx.isOpen}
		aria-controls={ctx.isOpen ? ctx.listboxId : undefined}
		aria-label={ctx.ariaLabel}
		aria-labelledby={ariaLabelledBy}
		aria-describedby={ctx.ariaDescribedBy}
		aria-required={ctx.isRequired || undefined}
		aria-readonly={ctx.isReadOnly || undefined}
		aria-invalid={ctx.isInvalid || undefined}
		data-select-trigger="true"
		data-state={ctx.isOpen ? 'open' : 'closed'}
		data-placeholder={hasSelection ? undefined : 'true'}
		data-readonly={ctx.isReadOnly || undefined}
		data-required={ctx.isRequired || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-button-root="true"
		data-disabled={ctx.isDisabled || undefined}
		data-pressed={ctx.isOpen || undefined}
	>
		{@render hostContent(host)}
	</button>
{/snippet}

{@render render()}
