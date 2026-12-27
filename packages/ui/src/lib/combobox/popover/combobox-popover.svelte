<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { useComboBoxContext } from '../root/context.js';
	// The panel without the modal behaviors (see `popover/content/modal.ts`): the list of a
	// combobox is never modal, and its app does not carry them.
	import PopoverRoot from '../../popover/root/popover-root.svelte';
	import PopoverPanel from '../../popover/content/popover-content.svelte';
	import { focusWithModality, type InputModality } from '../../primitives/input-modality.js';
	import { containWheel } from '../../primitives/contain-wheel.js';
	import type { PopoverOpenChangeDetails } from '../../popover/root/context.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	/**
	 * ComboBox.Popover - Just the floating container wrapper.
	 * Should contain ComboBox.ListBox as a child.
	 *
	 * The panel is not a dialog: it has `role="presentation"`, thus the listbox inside it is the
	 * popup the input controls (`aria-haspopup="listbox"`), as in Select.Popover. An unnamed
	 * `role="dialog"` around the listbox failed axe `aria-dialog-name`.
	 */
	type ComboBoxPopoverProps = Omit<
		ComponentProps<typeof PopoverPanel>,
		'open' | 'triggerRef' | 'onOpenChange' | 'children' | 'nonModal'
	> & {
		children?: Snippet;
		/**
		 * @deprecated The list of a combobox is never modal: a modal panel would hide the input
		 * from a screen reader and keep the focus away from it. The prop has no effect.
		 */
		nonModal?: boolean;
	};

	let {
		class: className = '',
		children,
		placement = 'bottom-start',
		nonModal: _nonModal,
		shouldCloseOnEscape = true,
		shouldCloseOnBlur = true,
		...contentProps
	}: ComboBoxPopoverProps = $props();

	const ctx = useComboBoxContext();
	let restoreListboxMaxHeight: (() => void) | undefined;

	function resolveFocusTarget(details?: PopoverOpenChangeDetails): HTMLElement | null {
		const rawTarget = details?.event?.target;
		if (!(rawTarget instanceof Node)) return null;
		if (ctx.inputRef?.contains(rawTarget)) return null;
		return rawTarget instanceof HTMLElement ? rawTarget : rawTarget.parentElement;
	}

	function handleOpenChange(open: boolean, details?: PopoverOpenChangeDetails) {
		if (!open) {
			// Cancel Popover.Root's close to prevent scheduleTriggerCloseFocus from
			// setting stale data-focused on the trigger. The combobox passes triggerRef
			// via prop (not Popover.Trigger), so Popover.Root never registers a
			// blur-cleanup listener and any data-focused it sets persists forever.
			//
			// IMPORTANT: the actual state change is deferred to a microtask so that
			// when Popover.Root's closePopover re-reads `isOpen` after the callback,
			// the derived value is still `true` and the guard succeeds. A synchronous
			// ctx.onOpenChange(false) would update the upstream signal immediately,
			// making the derived `false` and bypassing the guard despite the cancel.
			details?.cancel();

			if (details?.reason === 'outside-press') {
				const target = resolveFocusTarget(details);
				queueMicrotask(() => {
					ctx.onOpenChange(false);

					if (target) {
						focusWithModality(target, 'pointer' satisfies InputModality);
					}

					// If focus is still on the input (non-focusable target), blur it
					// so focusWithin becomes false.
					if (document.activeElement === ctx.inputRef) {
						ctx.inputRef?.blur();
					}
				});
				return;
			}

			queueMicrotask(() => {
				ctx.onOpenChange(false);
				// Back on Android, and `Escape` from inside the list, drop the text that was not
				// committed, as `Escape` in the input does.
				if (details?.reason === 'escape-key') ctx.handleInputBlur();
			});
			return;
		}

		ctx.onOpenChange(open);
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(contentProps.onmousedown, event)) return;
		ctx.markPopoverPointerDown();
	}

	function applyListboxViewportConstraint() {
		const listbox = ctx.listboxRef;
		if (!listbox) return;

		const previousInlineMaxHeight = listbox.style.maxHeight;
		const computedMaxHeight = getComputedStyle(listbox).maxHeight;

		listbox.style.maxHeight =
			computedMaxHeight && computedMaxHeight !== 'none'
				? `min(${computedMaxHeight}, var(--available-height))`
				: 'var(--available-height)';

		restoreListboxMaxHeight = () => {
			listbox.style.maxHeight = previousInlineMaxHeight;
		};
	}

	// The page must not scroll under the popover, and a scroll of the page closes it. The
	// wheel scrolls the panel, or a scrollable element inside it, while one of them can move.
	function handleWheel(event: WheelEvent) {
		if (consumerPrevents(contentProps.onwheel, event)) return;
		const element = event.currentTarget as HTMLElement;
		if (!element) return;
		containWheel(event, element);
	}

	$effect(() => {
		restoreListboxMaxHeight?.();
		restoreListboxMaxHeight = undefined;

		if (ctx.isOpen && ctx.listboxRef) {
			applyListboxViewportConstraint();
		}

		return () => {
			restoreListboxMaxHeight?.();
			restoreListboxMaxHeight = undefined;
		};
	});

	$effect(() => {
		if (ctx.isOpen) {
			ctx.inputRef?.focus();
		}
	});

	$effect(() => {
		ctx.setShouldCloseOnEscape(shouldCloseOnEscape);
		return () => {
			ctx.setShouldCloseOnEscape(true);
		};
	});

	$effect(() => {
		ctx.setShouldCloseOnBlur(shouldCloseOnBlur);
		return () => {
			ctx.setShouldCloseOnBlur(true);
		};
	});
</script>

<PopoverRoot open={ctx.isOpen} triggerRef={ctx.triggerRef} onOpenChange={handleOpenChange}>
	<PopoverPanel
		nonModal
		{placement}
		{shouldCloseOnEscape}
		{shouldCloseOnBlur}
		class={className}
		role="presentation"
		aria-modal={undefined}
		data-combobox-popover="true"
		{...contentProps}
		onmousedown={handleMouseDown}
		onwheel={handleWheel}
	>
		{#if children}
			{@render children()}
		{/if}
	</PopoverPanel>
</PopoverRoot>
