<script lang="ts" module>
	// The attributes that the part renders (see `DialogPart`).
	const NAMES: ReadonlySet<string> = new Set(['id', 'class']);
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { getDialogContext } from '../root/context.js';
	import { DialogPart } from '../root/dialog-part.js';

	/**
	 * Dialog.Description — supporting text announced after the title.
	 *
	 * Registers its id with the root, which hands it to `Dialog.Content` as
	 * `aria-describedby`, so a screen reader reads it when the dialog opens rather
	 * than only when the user happens to arrow onto it.
	 */
	type DialogDescriptionProps = {
		/** The text that a screen reader announces after the title. */
		children?: Snippet;
		/** The CSS class names of the paragraph. */
		class?: string;
		/** Replaces the id that the component makes. */
		id?: string;
	} & Omit<HTMLAttributes<HTMLParagraphElement>, 'class' | 'children' | 'id'>;

	let {
		children,
		class: className = '',
		id: idProp,
		...restProps
	}: DialogDescriptionProps = $props();

	const ctx = getDialogContext();

	if (!ctx) {
		throw new Error('Dialog.Description must be used inside a Dialog.Root');
	}

	const dialogCtx = ctx;
	const generatedId = $props.id();
	const id = $derived(idProp ?? generatedId);

	// Registered during setup, before `Dialog.Content` renders its attributes (see `Dialog.Title`).
	registerAtSetup(
		(key) => dialogCtx.registerDescription(key),
		() => id
	);

	// svelte-ignore state_referenced_locally
	const part = new DialogPart(
		restProps,
		NAMES,
		() => ({ id, class: className }),
		() => children
	);
	// The client renders the paragraph without a spread; the server renders it with one.
	const render = browser ? clientDescription : serverDescription;
</script>

{#snippet clientDescription()}
	<p data-dialog-description data-sync={part.sync}>{@render hostContent(part)}</p>
{/snippet}

{#snippet serverDescription()}
	<p {id} class={className} data-dialog-description {...restProps}>
		{@render children?.()}
	</p>
{/snippet}

{@render render()}
