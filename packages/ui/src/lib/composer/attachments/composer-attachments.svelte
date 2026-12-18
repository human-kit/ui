<script lang="ts">
	import { getComposerContext } from '../root/context.svelte.js';
	import type { ComposerAttachmentsProps } from '../types.js';

	let {
		class: className,
		element = $bindable(null),
		children,
		...rest
	}: ComposerAttachmentsProps = $props();

	const composer = getComposerContext();
	const remove = (id: string) => composer.removeAttachment(id);
	const retry = (id: string) => composer.retryAttachment(id);
</script>

<div
	{...rest}
	bind:this={element}
	class={className}
	data-composer-attachments=""
	data-empty={composer.attachments.length === 0 || undefined}
	data-uploading={composer.uploading || undefined}
>
	{@render children?.({ attachments: composer.attachments, remove, retry })}
</div>
