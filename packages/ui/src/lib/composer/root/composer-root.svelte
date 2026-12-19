<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { ComposerRootProps } from '../types.js';
	import { ComposerContext, setComposerContext } from './context.svelte.js';

	let {
		value = $bindable(),
		defaultValue,
		schema,
		placeholder,
		disabled = false,
		readonly = false,
		maxLength,
		submitOn = 'none',
		onSubmit,
		onValueChange,
		upload,
		attachmentMode = 'attachments',
		accept = 'image/*',
		onAttachmentsChange,
		plugins,
		formatAnnouncement,
		context = $bindable(),
		element = $bindable(null),
		children,
		class: className,
		...rest
	}: ComposerRootProps = $props();

	const composer = setComposerContext(
		new ComposerContext(() => ({
			schema,
			value,
			defaultValue,
			placeholder,
			disabled,
			readonly,
			maxLength,
			submitOn,
			onSubmit,
			upload,
			attachmentMode,
			accept,
			onAttachmentsChange,
			plugins,
			formatAnnouncement,
			onValueChange: (next) => {
				value = next;
				onValueChange?.(next);
				// Read back: a parent `$state` gives a proxy of `next`, not `next`. Compared with
				// the proxy, the effect below knows its own write with no warning and no parse.
				written = untrack(() => value);
			}
		}))
	);
	context = composer;

	// The value as the parent gave it back, the last time the composer wrote it or read it.
	let written: unknown = untrack(() => value);

	// A parent that passes `value` drives the document. The composer skips the value that it
	// wrote itself.
	$effect.pre(() => {
		const next = value;
		if (next === undefined || next === written) return;
		written = next;
		untrack(() => composer.setValue(next));
	});

	$effect(() => {
		void disabled;
		void readonly;
		void placeholder;
		untrack(() => composer.refresh());
	});

	onDestroy(() => composer.destroy());
</script>

<div
	{...rest}
	bind:this={element}
	class={className}
	data-composer-root=""
	data-disabled={composer.disabled || undefined}
	data-readonly={composer.readonly || undefined}
	data-empty={composer.isEmpty || undefined}
	data-focused={composer.focused || undefined}
	data-uploading={composer.uploading || undefined}
	data-limit-reached={composer.remaining !== undefined && composer.remaining <= 0
		? true
		: undefined}
>
	{@render children?.(composer)}
</div>
