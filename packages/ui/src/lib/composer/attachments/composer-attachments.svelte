<script lang="ts">
	import { tick } from 'svelte';
	import { getInteractionModality } from '../../primitives/input-modality.js';
	import { getComposerContext } from '../root/context.svelte.js';
	import type { ComposerAttachmentsProps } from '../types.js';

	let {
		class: className,
		element: elementProp = $bindable(),
		children,
		...rest
	}: ComposerAttachmentsProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element: HTMLDivElement | null = null;

	const composer = getComposerContext();

	/**
	 * The button that the user pressed can go away with its attachment, or with the error of it. The
	 * editor then takes the focus. Not after a tap: it would open the keyboard of a phone.
	 */
	const keepFocus = (action: (id: string) => void) => (id: string) => {
		const page = element?.ownerDocument;
		const focused =
			getInteractionModality() === 'keyboard' && !!element?.contains(page!.activeElement);
		action(id);
		if (!focused) return;
		void tick().then(() => {
			if (page!.activeElement === page!.body) composer.focus();
		});
	};
	const remove = keepFocus((id) => composer.removeAttachment(id));
	const retry = keepFocus((id) => composer.retryAttachment(id));
</script>

<div
	{...rest}
	bind:this={() => element, (node) => (elementProp = element = node)}
	class={className}
	data-composer-attachments=""
	data-empty={composer.attachments.length === 0 || undefined}
	data-uploading={composer.uploading || undefined}
>
	{@render children?.({ attachments: composer.attachments, remove, retry })}
</div>
