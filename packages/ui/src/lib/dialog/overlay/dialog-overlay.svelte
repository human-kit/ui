<script lang="ts" module>
	// The attributes that the part renders (see `DialogPart`).
	const NAMES: ReadonlySet<string> = new Set([
		'class',
		'data-state',
		'data-entering',
		'data-exiting',
		'data-starting-style',
		'data-ending-style',
		'data-nested',
		'style'
	]);
</script>

<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { getDialogContext } from '../root/context.js';
	import { getDialogPresenceContext } from '../root/presence-context.js';
	import { getOverlayZIndex } from '../root/dialog-stack.js';
	import { overlayStyle } from '../../primitives/layer-stack.js';
	import { DialogPart } from '../root/dialog-part.js';

	/**
	 * Dialog.Overlay - The backdrop overlay behind the dialog.
	 * Must be used inside a Dialog.Portal.
	 */
	type DialogOverlayProps = {
		/** The CSS class names of the overlay. */
		class?: string;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class'>;

	let { class: className = '', style, ...restProps }: DialogOverlayProps = $props();

	const ctx = getDialogContext();

	if (!ctx) {
		throw new Error('Dialog.Overlay must be used inside a Dialog.Root');
	}

	const dialogCtx = ctx;

	// Optional: present only inside Dialog.Portal, which times the exit for the two layers.
	const presence = getDialogPresenceContext();

	let overlayRef: HTMLElement | null = $state(null);
	// The enter is timed from the overlay itself: its motion can be of another kind than the motion
	// of the content, such as a keyframe animation over a content with a transition.
	const enter = createPresence(
		() => presence?.state !== 'closed',
		() => overlayRef,
		{ initiallyMounted: !presence?.isEntering }
	);

	// Calculate z-index based on dialog level from context
	const zIndex = $derived(getOverlayZIndex(dialogCtx.stackLevel));
	// The level counts each open dialog and drawer. Above the first, the page is already dim.
	const isNested = $derived(dialogCtx.stackLevel > 0);

	// svelte-ignore state_referenced_locally
	const part = new DialogPart(restProps, NAMES, () => ({
		class: className,
		'data-state': presence ? presence.state : 'open',
		'data-entering': enter.isEntering ? 'true' : undefined,
		'data-exiting': presence?.isExiting ? 'true' : undefined,
		'data-starting-style': enter.isStarting ? 'true' : undefined,
		'data-ending-style': presence?.isExiting ? 'true' : undefined,
		'data-nested': isNested ? 'true' : undefined,
		style: overlayStyle(zIndex, style)
	}));
	function bindOverlay(node: HTMLElement | null) {
		overlayRef = node;
		part.connect(node);
	}
	// The client renders the overlay without a spread; the server renders it with one.
	const render = browser ? clientOverlay : serverOverlay;
</script>

{#snippet clientOverlay()}
	<div bind:this={() => part.element, bindOverlay} data-dialog-overlay data-sync={part.sync}></div>
{/snippet}

{#snippet serverOverlay()}
	<div
		class={className}
		data-dialog-overlay
		data-state={presence ? presence.state : 'open'}
		data-entering={enter.isEntering || undefined}
		data-exiting={presence?.isExiting || undefined}
		data-starting-style={enter.isStarting || undefined}
		data-ending-style={presence?.isExiting || undefined}
		data-nested={isNested || undefined}
		style={overlayStyle(zIndex, style)}
		{...restProps}
	></div>
{/snippet}

{@render render()}
