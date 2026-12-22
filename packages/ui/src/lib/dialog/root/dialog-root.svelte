<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import { setDialogContext, type DialogContext } from './context.js';
	import type { DialogStateHelpers } from './types.js';
	import { focusFellToBody } from '../../primitives/trigger-focus-state.js';
	import {
		focusWithModality,
		getInteractionModality,
		resolveCloseInteractionModality
	} from '../../primitives/input-modality.js';
	import type { DialogCloseReason } from './context.js';

	/**
	 * Dialog.Root - State management wrapper for Dialog components.
	 * Provides context for Trigger and Content children.
	 */
	type DialogRootProps = {
		/** The open state. By default it goes in the two directions: use `bind:open`. */
		open?: boolean;
		/** The open state at the start, for when you give no `open`. */
		defaultOpen?: boolean;
		/**
		 * Give your own code full control of the open state. The component stops to write back to
		 * `open`, and it reports only through `onOpenChange`. Thus the parent can refuse a change: the
		 * parent does not send the new value down. The default is off, because `bind:open` is the usual
		 * case and it needs the write-back.
		 */
		controlledOpen?: boolean;
		/** The component calls it when the open state changes. */
		onOpenChange?: (open: boolean) => void;
		/**
		 * The reference to the trigger element. Set it in your own code, or let Dialog.Trigger set it.
		 */
		triggerRef?: HTMLElement | null;
		/** The children snippet. It receives the state functions: { close, open, toggle, isOpen }. */
		children?: Snippet<[DialogStateHelpers]>;
	};

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		controlledOpen = false,
		onOpenChange,
		triggerRef = $bindable(),
		children
	}: DialogRootProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let ownTrigger = $state.raw<HTMLElement | null>(null);
	const currentTrigger = $derived(triggerRef === undefined ? ownTrigger : triggerRef);

	const generatedId = $props.id();
	const titleId = `${generatedId}-label`;

	// Use function to capture initial value only (not reactive)
	let isOpenInternal = $state((() => defaultOpen)());

	// Stack level for z-index calculation
	let stackLevel = $state(0);

	// Label/description ids, in registration order. Arrays rather than a single id
	// because `aria-labelledby` takes a list, and a dialog may legitimately be named
	// by more than one element.
	let labelIds = $state<string[]>([]);
	let descriptionIds = $state<string[]>([]);

	// `open` wins whenever it is supplied — that covers both `bind:open` and a plain
	// `open={...}` — and the internal state only carries the fully uncontrolled case.
	// Controlled-ness is NOT inferred from `open` being defined: `bind:open={value}` and
	// `open={value}` are indistinguishable at runtime, so inferring it silently broke
	// every `bind:open` seeded with `false`. It is opt-in via `controlledOpen` instead.
	const isOpen = $derived(controlledOpen ? Boolean(openProp) : (openProp ?? isOpenInternal));

	function setOpen(value: boolean) {
		onOpenChange?.(value);

		// Fully controlled: the parent owns the state and reacts in `onOpenChange`,
		// flowing the value back down (or ignoring it to reject the change). Writing
		// `openProp` here would locally override the parent's prop.
		if (controlledOpen) return;

		isOpenInternal = value;
		// Sync bindable prop
		openProp = value;
	}

	function toggle() {
		setOpen(!isOpen);
	}

	function openDialog() {
		setOpen(true);
	}

	/**
	 * Focuses `target`, and tries once more after the update this close kicks off.
	 *
	 * While a modal dialog is open, `ariaHideOutside` marks everything outside the
	 * panel `inert` — the trigger included — and `focus()` on an inert element is a
	 * no-op. The attribute is only lifted during that update, so the first attempt
	 * can silently land on `<body>`. It does exactly that whenever the panel has an
	 * exit animation, which keeps the content (and the `inert` with it) alive past
	 * the state change. The retry costs nothing when the first attempt worked.
	 */
	function restoreFocusTo(
		target: HTMLElement,
		modality: ReturnType<typeof resolveCloseInteractionModality>,
		reason: string = 'imperative-action'
	) {
		// An outside press moves the focus after this runs: the browser sends it to the
		// pressed element, and to the body when that element takes no focus — which is every
		// element outside a modal, since the page is inert. A restore made now is undone a
		// moment later, so it waits a frame and then fills the gap the press left.
		if (reason === 'outside-press') {
			requestAnimationFrame(() => {
				if (!target.isConnected || !focusFellToBody()) return;
				focusWithModality(target, modality);
			});
			return;
		}
		focusWithModality(target, modality);
		if (document.activeElement === target) return;

		void tick().then(() => {
			if (!target.isConnected || document.activeElement === target) return;
			focusWithModality(target, modality);
		});
	}

	function closeDialog(reason: DialogCloseReason = 'imperative-action', event?: Event) {
		const wasOpen = isOpen;
		setOpen(false);
		// A controlled parent may have rejected the close (by not flowing `false`
		// back down) — don't steal focus while the dialog is still open.
		if (!wasOpen || isOpen) return;
		closeFocusHandled = true;
		if (currentTrigger) {
			restoreFocusTo(currentTrigger, resolveCloseInteractionModality(reason, event), reason);
		}
	}

	function setTriggerRef(el: HTMLElement | null) {
		ownTrigger = triggerRef = el;
	}

	// The panel element, to tell whether the focus is still in the dialog when it closes.
	let contentElement: HTMLElement | null = null;
	// Set when `closeDialog` already returned the focus for the close in progress.
	let closeFocusHandled = false;
	let previousOpen = untrack(() => isOpen);

	// A close that does not go through `closeDialog` (the parent writes `false` to a bound `open`)
	// returns the focus the same way. The focus moves only when it is still in the panel or on the
	// body: a focus that the user gave to a different element stays there.
	$effect(() => {
		const open = isOpen;
		untrack(() => {
			const closed = previousOpen && !open;
			previousOpen = open;
			if (!closed) return;
			if (closeFocusHandled) {
				closeFocusHandled = false;
				return;
			}
			const active = document.activeElement;
			const focusInPanel = !!contentElement && !!active && contentElement.contains(active);
			if (currentTrigger && (focusInPanel || focusFellToBody())) {
				restoreFocusTo(currentTrigger, getInteractionModality());
			}
		});
	});

	function handleOpenChange(newOpen: boolean) {
		setOpen(newOpen);
	}

	function setStackLevel(level: number) {
		stackLevel = level;
	}

	const ctx: DialogContext = {
		get isOpen() {
			return isOpen;
		},
		get triggerRef() {
			return currentTrigger;
		},
		get stackLevel() {
			return stackLevel;
		},
		titleId,
		get labelledBy() {
			return labelIds.length > 0 ? labelIds.join(' ') : undefined;
		},
		get describedBy() {
			return descriptionIds.length > 0 ? descriptionIds.join(' ') : undefined;
		},
		// `untrack` is load-bearing: these are called from an `$effect` inside
		// Dialog.Title/Description, and reading the list to append to it would
		// subscribe that effect to the very state it writes — an update loop that
		// registers the same id forever.
		registerLabel(id: string) {
			untrack(() => {
				labelIds = [...labelIds, id];
			});
			return () =>
				untrack(() => {
					labelIds = labelIds.filter((candidate) => candidate !== id);
				});
		},
		registerDescription(id: string) {
			untrack(() => {
				descriptionIds = [...descriptionIds, id];
			});
			return () =>
				untrack(() => {
					descriptionIds = descriptionIds.filter((candidate) => candidate !== id);
				});
		},
		setTriggerRef,
		setContentElement(el: HTMLElement | null) {
			contentElement = el;
		},
		setStackLevel,
		toggle,
		open: openDialog,
		close: closeDialog,
		onOpenChange: handleOpenChange
	};

	setDialogContext(ctx);
</script>

<!--
	Zero-arg wrappers, NOT the internal functions: snippet helpers are typed `() => void`,
	so consumers write `onclick={close}` and the DOM handler passes the MouseEvent as the
	first argument — which `closeDialog` would misread as its `reason` (degrading the
	close-focus modality resolution).
-->
{@render children?.({
	close: () => closeDialog('imperative-action'),
	open: () => openDialog(),
	toggle: () => toggle(),
	isOpen
})}
