<script lang="ts">
	import { Composer } from '../index.js';
	import type { ComposerRootProps } from '../types.js';
	import type { ComposerContext } from './context.svelte.js';

	type Props = Omit<ComposerRootProps, 'children' | 'context'> & {
		onContext?: (context: ComposerContext) => void;
		toolbar?: boolean;
		attachments?: boolean;
		toolbarLabel?: string;
	};

	let {
		onContext,
		toolbar = true,
		attachments = true,
		toolbarLabel = 'Formatting',
		value = $bindable(),
		...rest
	}: Props = $props();

	let context = $state<ComposerContext>();
	$effect(() => {
		if (context) onContext?.(context);
	});
</script>

<Composer.Root {...rest} bind:value bind:context data-testid="root">
	{#snippet children(composer)}
		{#if toolbar}
			<Composer.Toolbar aria-label={toolbarLabel} data-testid="toolbar">
				<Composer.Toggle mark="bold" aria-label="Bold" data-testid="bold">B</Composer.Toggle>
				<Composer.Toggle mark="italic" aria-label="Italic" data-testid="italic">I</Composer.Toggle>
				<Composer.Toggle mark="strike" aria-label="Strikethrough" data-testid="strike"
					>S</Composer.Toggle
				>
				<Composer.Toggle mark="code" aria-label="Code" data-testid="code">C</Composer.Toggle>
				<Composer.Button command="bulletList" aria-label="Bulleted list" data-testid="bulletList"
					>•</Composer.Button
				>
				<Composer.Toggle node="orderedList" aria-label="Numbered list" data-testid="orderedList"
					>1.</Composer.Toggle
				>
				<Composer.Toggle node="blockquote" aria-label="Quote" data-testid="blockquote"
					>“</Composer.Toggle
				>
				<Composer.Toggle node="codeBlock" aria-label="Code block" data-testid="codeBlock"
					>{'{}'}</Composer.Toggle
				>
				<Composer.Button command="undo" aria-label="Undo" data-testid="undo">↶</Composer.Button>
				<Composer.Button command="redo" aria-label="Redo" data-testid="redo">↷</Composer.Button>
				<Composer.UploadTrigger aria-label="Attach" data-testid="attach">+</Composer.UploadTrigger>
			</Composer.Toolbar>
		{/if}
		<Composer.Content aria-label="Message" data-testid="content" />
		{#if attachments}
			<Composer.Attachments data-testid="attachments">
				{#snippet children({ attachments, remove, retry })}
					{#each attachments as attachment (attachment.id)}
						<div
							data-testid="attachment"
							data-status={attachment.status}
							data-progress={attachment.progress}
							data-url={attachment.url ?? ''}
						>
							{attachment.name}
							<button type="button" data-testid="remove" onclick={() => remove(attachment.id)}>
								Remove
							</button>
							<button type="button" data-testid="retry" onclick={() => retry(attachment.id)}>
								Retry
							</button>
						</div>
					{/each}
				{/snippet}
			</Composer.Attachments>
		{/if}
		<output data-testid="count">{composer.characterCount}</output>
	{/snippet}
</Composer.Root>
