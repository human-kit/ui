<script lang="ts" module>
	// The attributes that the part renders (see `DialogPart`).
	const NAMES: ReadonlySet<string> = new Set(['id', 'class']);
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { getDialogContext } from '../root/context.js';
	import { DialogPart } from '../root/dialog-part.js';

	/**
	 * Dialog.Title — the dialog's accessible name.
	 *
	 * Registers its id with the root, which hands it to `Dialog.Content` as
	 * `aria-labelledby`. Writing a bare heading instead leaves the dialog unnamed: a
	 * `role="dialog"` takes its name from `aria-labelledby`/`aria-label`, never from
	 * the text inside it.
	 */
	type DialogTitleProps = {
		/** The name of the dialog. */
		children?: Snippet;
		/** The CSS class names of the heading. */
		class?: string;
		/** Replaces the id that the component makes. */
		id?: string;
	} & Omit<HTMLAttributes<HTMLHeadingElement>, 'class' | 'children' | 'id'>;

	let { children, class: className = '', id: idProp, ...restProps }: DialogTitleProps = $props();

	const ctx = getDialogContext();

	if (!ctx) {
		throw new Error('Dialog.Title must be used inside a Dialog.Root');
	}

	const dialogCtx = ctx;
	const generatedId = $props.id();
	// The first title takes the id that the server gave to the content (see `Dialog.Content`).
	const defaultId = untrack(() => (dialogCtx.labelledBy ? generatedId : dialogCtx.titleId));
	const id = $derived(idProp ?? defaultId);

	// Registered during setup, before `Dialog.Content` renders its attributes: the content then
	// gets its name in its first render, not in a second one. The unregister runs on destroy,
	// and again whenever the id changes.
	registerAtSetup(
		(key) => dialogCtx.registerLabel(key),
		() => id
	);

	// svelte-ignore state_referenced_locally
	const part = new DialogPart(
		restProps,
		NAMES,
		() => ({ id, class: className }),
		() => children
	);
	// The client renders the heading without a spread; the server renders it with one. A client
	// build drops the server copy.
	const render = browser ? clientTitle : serverTitle;
</script>

{#snippet clientTitle()}
	<h2 data-dialog-title data-sync={part.sync}>{@render hostContent(part)}</h2>
{/snippet}

{#snippet serverTitle()}
	<h2 {id} class={className} data-dialog-title {...restProps}>
		{@render children?.()}
	</h2>
{/snippet}

{@render render()}
