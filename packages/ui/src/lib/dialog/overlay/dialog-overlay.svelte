<script lang="ts" module>
	// The attributes that the part renders (see `DialogPart`).
	const NAMES: ReadonlySet<string> = new Set([
		'class',
		'data-state',
		'data-entering',
		'data-exiting',
		'style'
	]);
</script>

<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { getDialogContext } from '../root/context.js';
	import { getDialogPresenceContext } from '../root/presence-context.js';
	import { getOverlayZIndex } from '../root/dialog-stack.js';
	import { COVER, layerStyle } from '../../primitives/layer-stack.js';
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

	// Optional: present only inside Dialog.Portal. Mirrors the content's enter/exit phase so the
	// backdrop can fade in step with it.
	const presence = getDialogPresenceContext();

	// Calculate z-index based on dialog level from context
	const zIndex = $derived(getOverlayZIndex(dialogCtx.stackLevel));

	// svelte-ignore state_referenced_locally
	const part = new DialogPart(restProps, NAMES, () => ({
		class: className,
		'data-state': presence ? presence.state : 'open',
		'data-entering': presence?.isEntering ? 'true' : undefined,
		'data-exiting': presence?.isExiting ? 'true' : undefined,
		style: layerStyle(zIndex, style, COVER)
	}));
	// The client renders the overlay without a spread; the server renders it with one.
	const render = browser ? clientOverlay : serverOverlay;
</script>

{#snippet clientOverlay()}
	<div
		bind:this={() => part.element, (node) => part.connect(node)}
		data-dialog-overlay
		data-sync={part.sync}
	></div>
{/snippet}

{#snippet serverOverlay()}
	<div
		class={className}
		data-dialog-overlay
		data-state={presence ? presence.state : 'open'}
		data-entering={presence?.isEntering || undefined}
		data-exiting={presence?.isExiting || undefined}
		style={layerStyle(zIndex, style, COVER)}
		{...restProps}
	></div>
{/snippet}

{@render render()}
