<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any -- the harness takes any trigger */
	import Mention from '../index.js';
	import type { MentionTrigger, MentionSelectDetails } from '../core/controller.svelte.js';
	import type { MentionValueDetails } from '../core/text-field.svelte.js';

	type Person = { id: string; label: string; disabled?: boolean };

	const people: Person[] = [
		{ id: 'user:1', label: 'Ana Gómez' },
		{ id: 'user:2', label: 'Bruno Díaz' },
		{ id: 'user:3', label: 'Carla Ruiz' }
	];
	const topics = [
		{ id: 'topic:1', label: 'design' },
		{ id: 'topic:2', label: 'release' }
	];

	type Props = {
		id?: string;
		field?: 'input' | 'textarea';
		triggers?: MentionTrigger<any>[];
		defaultValue?: string;
		atomicDelete?: boolean;
		insertSpace?: boolean;
		autoHighlight?: boolean;
		highlight?: boolean;
		/** More styles for the field, after the ones of the harness. */
		fieldStyle?: string;
		/** More attributes for the field, such as `disabled`. */
		fieldProps?: { disabled?: boolean; form?: string };
		disabledId?: string;
		name?: string;
		onSelect?: (details: MentionSelectDetails<any>) => void;
		onValueChange?: (value: string, details: MentionValueDetails) => void;
		onOpenChange?: (open: boolean) => void;
		onQueryChange?: (match: { trigger: string; query: string } | null) => void;
	};

	let {
		id = 'mention',
		field = 'textarea',
		triggers = [
			{ char: '@', items: people },
			{ char: '#', items: topics }
		],
		defaultValue,
		atomicDelete = false,
		insertSpace = true,
		autoHighlight = true,
		highlight = false,
		fieldStyle = '',
		fieldProps = {},
		disabledId,
		name,
		onSelect,
		onValueChange,
		onOpenChange,
		onQueryChange
	}: Props = $props();

	let value = $state<string | undefined>(undefined);
</script>

<Mention.Root
	{id}
	{triggers}
	{insertSpace}
	{autoHighlight}
	{onSelect}
	{onOpenChange}
	{onQueryChange}
>
	<div style="position: relative; width: 320px;">
		{#if field === 'input'}
			<Mention.Input
				aria-label="Message"
				bind:value
				{defaultValue}
				{atomicDelete}
				{name}
				{...fieldProps}
				{onValueChange}
				style="width: 300px; font: 16px/20px monospace; padding: 4px; border: 1px solid; {fieldStyle}"
			/>
		{:else}
			<Mention.Textarea
				aria-label="Message"
				bind:value
				{defaultValue}
				{atomicDelete}
				{name}
				{...fieldProps}
				{onValueChange}
				rows={3}
				style="width: 300px; font: 16px/20px monospace; padding: 4px; border: 1px solid; {fieldStyle}"
			/>
		{/if}
		{#if highlight}
			<Mention.Highlight
				style="position: absolute; inset: 0; pointer-events: none; color: transparent;"
			/>
		{/if}
	</div>
	<Mention.Popup data-testid="popup">
		<Mention.Loading>Loading people</Mention.Loading>
		<Mention.Empty>
			{#snippet children(query)}{query ? `No match for ${query}` : 'Nothing to show'}{/snippet}
		</Mention.Empty>
		<Mention.List aria-label="People">
			{#snippet children(item)}
				<Mention.Item {item} disabled={item.id === disabledId}>{item.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
<output data-testid="value">{value ?? ''}</output>
