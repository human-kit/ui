<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any -- the harness takes any trigger */
	import Mention from '../../mention/index.js';
	import type {
		MentionSelectDetails,
		MentionTrigger
	} from '../../mention/core/controller.svelte.js';
	import type { MentionToken } from '../../mention/core/markup.js';
	import { Composer } from '../index.js';
	import { createComposerSchema, mentionNodeSpec } from '../core/schema.js';
	import type { ComposerSubmitOn } from '../core/plugins.js';
	import type {
		ComposerContext,
		ComposerSubmitDetail,
		ComposerValue
	} from '../root/context.svelte.js';

	const people = [
		{ id: 'user:1', label: 'Ana Gómez' },
		{ id: 'user:2', label: 'Bruno Díaz' },
		{ id: 'user:3', label: 'Carla Ruiz' }
	];
	const topics = [
		{ id: 'topic:1', label: 'design' },
		{ id: 'topic:2', label: 'release' }
	];
	const commands = [{ id: 'cmd:shrug', label: 'shrug' }];

	type Props = {
		triggers?: MentionTrigger<any>[];
		defaultValue?: ComposerValue;
		submitOn?: ComposerSubmitOn;
		onSubmit?: (detail: ComposerSubmitDetail) => void;
		onSelect?: (details: MentionSelectDetails<any>) => void;
		onValueChange?: (value: ComposerValue) => void;
		onContext?: (context: ComposerContext) => void;
		customChip?: boolean;
		pasteMarkup?: boolean;
		mounted?: boolean;
	};

	let {
		triggers = [
			{ char: '@', items: people },
			{ char: '#', items: topics },
			{ char: '/', items: commands }
		],
		defaultValue,
		submitOn = 'enter',
		onSubmit,
		onSelect,
		onValueChange,
		onContext,
		customChip = false,
		pasteMarkup = true,
		mounted = true
	}: Props = $props();

	const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
	let context = $state<ComposerContext>();
	$effect(() => {
		if (context) onContext?.(context);
	});
</script>

{#snippet custom(token: MentionToken)}
	<b data-testid="chip-content">{token.trigger}{token.label}</b>
{/snippet}

<Mention.Root id="composer-mention" {triggers} {onSelect}>
	<Composer.Root {schema} {defaultValue} {submitOn} {onSubmit} {onValueChange} bind:context>
		<Composer.Content
			aria-label="Message"
			data-testid="content"
			style="width: 320px; font: 16px/20px monospace;"
		/>
		{#if mounted}
			<Composer.Mention chip={customChip ? custom : undefined} {pasteMarkup} />
		{/if}
	</Composer.Root>
	<Mention.Popup data-testid="popup">
		<Mention.Loading>Loading</Mention.Loading>
		<Mention.Empty>
			{#snippet children(query)}{query ? `No match for ${query}` : 'Nothing to show'}{/snippet}
		</Mention.Empty>
		<Mention.List aria-label="Suggestions">
			{#snippet children(item)}
				<Mention.Item {item}>{item.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
