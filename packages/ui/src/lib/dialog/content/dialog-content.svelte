<script lang="ts" module>
	// The attributes that the part renders (see `DialogPart`).
	const NAMES: ReadonlySet<string> = new Set([
		'class',
		'aria-modal',
		'aria-labelledby',
		'aria-describedby',
		'inert',
		'data-state',
		'data-entering',
		'data-exiting',
		'data-starting-style',
		'data-ending-style'
	]);
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { onMount, onDestroy } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { attachActions } from '../../primitives/attach-actions.svelte.js';
	import { setSelectionHost } from '../../primitives/selection-host.js';
	import { focusTrap } from '../../primitives/focus-trap.js';
	import { scrollLock } from '../../primitives/scroll-lock.js';
	import { clickOutside } from '../../primitives/click-outside.js';
	import { ariaHideOutside } from '../../primitives/aria-hide-outside.js';
	import { keepsPage } from '../../primitives/page-release.js';
	import { getDialogContext } from '../root/context.js';
	import { getDialogPresenceContext } from '../root/presence-context.js';
	import { DialogPart } from '../root/dialog-part.js';
	import {
		pushDialog,
		popDialog,
		isTopmostDialog,
		ownsKeys,
		getContentZIndex,
		getDialogLevel,
		subscribeDialogStack,
		updateCloseRequest
	} from '../root/dialog-stack.js';
	import { isDismissKey } from '../../internal/composition.js';

	/**
	 * Dialog.Content - The centered modal dialog panel.
	 * Must be used inside a Dialog.Portal.
	 */
	type DialogContentProps = {
		/** The content of the dialog. */
		children?: Snippet;
		/** The CSS class names of the dialog container. */
		class?: string;
		/** Closes the dialog when the user clicks outside it. */
		shouldCloseOnInteractOutside?: boolean;
		/** Closes the dialog when the user pushes the `Escape` key. */
		shouldCloseOnEscape?: boolean;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>;

	let {
		children,
		class: className = '',
		shouldCloseOnInteractOutside = true,
		shouldCloseOnEscape = true,
		...restProps
	}: DialogContentProps = $props();

	const ctx = getDialogContext();

	// A list in this overlay closes the overlay's own flow, not a menu around it.
	setSelectionHost(null);

	if (!ctx) {
		throw new Error('Dialog.Content must be used inside a Dialog.Root');
	}

	const dialogCtx = ctx;

	// Optional: present only when rendered inside Dialog.Portal. Drives enter/exit animation and
	// lets the Portal time the exit from this element. Falls back to "always open" when absent.
	const presence = getDialogPresenceContext();
	const isOpen = $derived(presence ? presence.state === 'open' : true);

	// The scroll lock must survive the exit animation: releasing it the moment `isOpen`
	// flips false brings the page scrollbar back mid-exit and shifts the layout behind
	// the still-visible panel. It releases only once the exit has finished (unmount).
	const shouldLockScroll = $derived(presence ? isOpen || presence.isExiting : true);

	let dialogRef: HTMLElement | undefined = $state();
	let dialogId: symbol | null = null;
	let dialogLevel = $state(0);

	// Register this element so Dialog.Portal can measure its exit animation before unmounting.
	$effect(() => {
		presence?.setMotionTarget(dialogRef ?? null);
		return () => presence?.setMotionTarget(null);
	});

	/**
	 * Closes on an outside press only if this is the topmost dialog. `false` tells
	 * `clickOutside` that nothing closed, so the press keeps its `click`.
	 */
	function closeIfTopmost(event: MouseEvent) {
		if (!isTopmostDialog(dialogId)) return false;
		dialogCtx.close('outside-press', event);
		// The parent can refuse. The page is inert, and the press would take the focus to the body.
		if (isOpen) event.preventDefault();
	}

	function handleKeydown(event: KeyboardEvent) {
		// Another layer (or a widget like a range-selection calendar) already consumed
		// this Escape — a single keypress must dismiss at most one thing.
		if (event.defaultPrevented) return;
		if (isDismissKey(event) && isOpen && shouldCloseOnEscape) {
			// Only handle if this is the topmost dismissable layer (a popover or menu
			// opened inside the dialog sits above it in the unified layer stack).
			if (ownsKeys(dialogId)) {
				event.preventDefault();
				dialogCtx.close('escape-key', event);
			}
		}
	}

	// Back on Android is the `Escape` of a phone, thus it follows the same rule and reason.
	function closeOnRequest(event: Event) {
		if (shouldCloseOnEscape) dialogCtx.close('escape-key', event);
	}

	// The layer stays in the stack through the exit, and Back is no longer for it.
	$effect(() => {
		void isOpen;
		updateCloseRequest();
	});

	let unsubscribeStack: (() => void) | null = null;

	onMount(() => {
		if (!browser) return;
		// Register this dialog in the stack
		const id = (dialogId = pushDialog(
			() => !isOpen,
			() => closeOnRequest
		).id);
		// The level is the dialog's CURRENT index in the stack, not a value frozen at push
		// time: with two sibling dialogs, closing and reopening the first used to mint it the
		// same level as the still-open second one (duplicate z-index). Re-derive on every
		// stack change so reopened siblings never share a level.
		const syncLevel = () => {
			dialogLevel = getDialogLevel(id);
			// Share level with overlay via context
			dialogCtx.setStackLevel(dialogLevel);
		};
		syncLevel();
		unsubscribeStack = subscribeDialogStack(syncLevel);
		document.addEventListener('keydown', handleKeydown);
	});

	onDestroy(() => {
		if (!browser) return;
		unsubscribeStack?.();
		unsubscribeStack = null;
		// Unregister this dialog from the stack
		if (dialogId) {
			popDialog(dialogId);
		}
		document.removeEventListener('keydown', handleKeydown);
	});

	// A press outside that does not close the dialog must not take the focus out of it.
	function keepFocus(event: MouseEvent) {
		if (!shouldCloseOnInteractOutside && event.target === event.currentTarget)
			event.preventDefault();
	}

	// Calculate z-index based on dialog level
	const zIndex = $derived(getContentZIndex(dialogLevel));

	// The attributes that follow the state. `inert` already removes the closed dialog from the
	// a11y tree AND prevents focus, so no `aria-hidden` is needed: setting both meant that during
	// the exit animation (content still mounted, `isOpen` already false) a descendant that
	// retained focus sat under `aria-hidden`, tripping the browser's "aria-hidden on a focused
	// element" warning.
	// svelte-ignore state_referenced_locally
	const part = new DialogPart(restProps, NAMES, () => ({
		class: className,
		'aria-modal': isOpen ? 'true' : undefined,
		'aria-labelledby': dialogCtx.labelledBy,
		'aria-describedby': dialogCtx.describedBy,
		inert: isOpen || keepsPage(dialogRef) ? undefined : '',
		'data-state': isOpen ? 'open' : 'closed',
		'data-entering': presence?.isEntering ? 'true' : undefined,
		'data-exiting': presence?.isExiting ? 'true' : undefined,
		'data-starting-style': presence?.isStarting ? 'true' : undefined,
		'data-ending-style': presence?.isExiting ? 'true' : undefined
	}));

	function bindDialog(node: HTMLElement | null) {
		dialogRef = node ?? undefined;
		dialogCtx.setContentElement(node);
		// The id that the server gave can have no title. The first sync writes the right one.
		node?.removeAttribute('aria-labelledby');
		part.connect(node);
	}

	// The client renders the panel without a spread; the server renders it with one. A client
	// build drops the server copy.
	const render = browser ? clientDialog : serverDialog;
</script>

<!--
	Centering layer. The panel is centered via grid (not a `transform`), leaving the panel's own
	`transform` free for enter/exit animations (zoom/slide) — the same freedom Popover.Content has
	because it positions with top/left. The layer carries the stacking z-index.
-->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	data-dialog-positioner
	onmousedown={keepFocus}
	style="
		position: fixed;
		inset: 0;
		z-index: {zIndex};
		display: grid;
		place-items: center;
	"
>
	{@render render()}
</div>

{#snippet clientDialog()}
	<div
		bind:this={() => dialogRef, bindDialog}
		role="dialog"
		data-dialog-content
		data-sync={part.sync}
		{@attach attachActions((use) => {
			use(clickOutside, () => ({
				handler: closeIfTopmost,
				enabled: isOpen && shouldCloseOnInteractOutside,
				ignore: [dialogCtx.triggerRef]
			}));
			use(focusTrap, () => ({ enabled: isOpen, trigger: dialogCtx.triggerRef }));
			use(scrollLock, () => shouldLockScroll);
			use(ariaHideOutside, () => isOpen);
		})}
	>
		{#if children}
			{@render children()}
		{/if}
	</div>
{/snippet}

{#snippet serverDialog()}
	<!-- The title comes after the panel: the panel gives the id that the title takes. -->
	<div
		class={className}
		role="dialog"
		aria-modal={isOpen ? 'true' : undefined}
		aria-labelledby={restProps['aria-label'] ? undefined : dialogCtx.titleId}
		aria-describedby={dialogCtx.describedBy}
		inert={!isOpen}
		data-dialog-content
		data-state={isOpen ? 'open' : 'closed'}
		data-entering={presence?.isEntering || undefined}
		data-exiting={presence?.isExiting || undefined}
		data-starting-style={presence?.isStarting || undefined}
		data-ending-style={presence?.isExiting || undefined}
		{...restProps}
	>
		{#if children}
			{@render children()}
		{/if}
	</div>
{/snippet}
