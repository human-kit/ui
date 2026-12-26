<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { ComposerRootProps } from '../types.js';
	import { ComposerContext, setComposerContext } from './context.svelte.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { readable } from 'svelte/store';

	let {
		value: valueProp = $bindable(),
		defaultValue,
		schema,
		placeholder,
		disabled = false,
		readonly = false,
		maxLength,
		submitOn = 'none',
		hasSendButton = true,
		onSubmit,
		onValueChange,
		upload,
		attachmentMode = 'attachments',
		accept = 'image/*',
		onReject,
		onAttachmentsChange,
		plugins,
		formatAnnouncement,
		context = $bindable(),
		element = $bindable(),
		children,
		class: className,
		ondragover,
		ondrop,
		...rest
	}: ComposerRootProps = $props();

	const locale = useLocaleContextOptional()?.locale ?? readable<string | undefined>(undefined);

	const keptValue = keptProp(
		() => [rest.valueOf(), rest],
		'value',
		() => valueProp,
		(next) => (valueProp = next),
		() => (next) => composer.isGiven(next)
	);

	const composer: ComposerContext = setComposerContext(
		new ComposerContext(() => ({
			schema,
			value: keptValue.value,
			defaultValue,
			placeholder,
			disabled,
			readonly,
			maxLength,
			submitOn,
			hasSendButton,
			onSubmit,
			upload,
			attachmentMode,
			accept,
			onReject,
			locale: $locale,
			onAttachmentsChange,
			plugins,
			formatAnnouncement,
			onValueChange: (next) => {
				keptValue.value = next;
				onValueChange?.(next);
				// Read back: a parent `$state` gives a proxy of `next`, not `next`. Compared with
				// the proxy, the effect below knows its own write with no warning and no parse.
				written = untrack(() => keptValue.value);
			}
		}))
	);
	context = composer;

	// The value as the parent gave it back, the last time the composer wrote it or read it.
	let written: unknown = untrack(() => keptValue.value);

	// A parent that passes `value` drives the document. The composer skips the value that it
	// wrote itself.
	$effect.pre(() => {
		const next = keptValue.value;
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

	// A file that falls outside the editor must not make the browser open it and leave the page.
	// The editor takes a drop on itself first and cancels the event, so it is never taken twice.
	const hasFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files');

	function handleDragOver(event: DragEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		ondragover?.(event);
		if (event.defaultPrevented || !hasFiles(event)) return;
		event.preventDefault();
		if (event.dataTransfer && !composer.canUpload) event.dataTransfer.dropEffect = 'none';
	}

	function handleDrop(event: DragEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		ondrop?.(event);
		if (event.defaultPrevented || !hasFiles(event)) return;
		event.preventDefault();
		composer.uploadFiles([...(event.dataTransfer?.files ?? [])]);
	}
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
	data-failed={composer.failed || undefined}
	ondragover={handleDragOver}
	ondrop={handleDrop}
	data-limit-reached={composer.remaining !== undefined && composer.remaining <= 0
		? true
		: undefined}
>
	{@render children?.(composer)}
</div>
