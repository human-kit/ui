<script lang="ts" module>
	import type { CommandItem } from '../types.js';

	export const ITEMS: CommandItem[] = [
		{ id: 'new', label: 'New file', group: 'Files', shortcut: 'Mod+Shift+Y' },
		{ id: 'open', label: 'Open file', group: 'Files', keywords: ['browse'] },
		{
			id: 'theme',
			label: 'Change theme',
			group: 'Settings',
			items: [
				{ id: 'light', label: 'Light' },
				{ id: 'dark', label: 'Dark' }
			]
		},
		{ id: 'locked', label: 'Locked', group: 'Settings', disabled: true },
		{
			id: 'profile',
			label: 'Profile',
			description: 'Your name and photo',
			group: 'Settings',
			href: '#profile'
		}
	];
</script>

<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { Command } from '../index.js';
	import type { CommandRootProps } from '../types.js';

	let {
		inDialog = false,
		trigger = true,
		virtualized,
		locale = 'en',
		tall = false,
		close = false,
		query = $bindable(''),
		open = $bindable(false),
		items = ITEMS,
		...props
	}: Omit<CommandRootProps, 'children'> & {
		inDialog?: boolean;
		trigger?: boolean;
		virtualized?: boolean;
		locale?: string;
		tall?: boolean;
		close?: boolean;
	} = $props();
</script>

{#snippet menu()}
	<Command.Back>Back</Command.Back>
	<Command.Input placeholder="Search" />
	<Command.List {virtualized} style="max-height: 240px; overflow-y: auto; position: relative">
		{#snippet children(item)}
			<Command.Item {item} style="padding: 8px{tall && item.description ? '; height: 70px' : ''}">
				<b>{item.label}</b>
				{#if item.description}<small>{item.description}</small>{/if}
				{#if item.shortcut}<Command.Shortcut keys={item.shortcut} />{/if}
			</Command.Item>
		{/snippet}
	</Command.List>
	<Command.Loading />
	<Command.Empty />
	<Command.Error>
		{#snippet children({ retry })}<button type="button" onclick={retry}>Retry</button>{/snippet}
	</Command.Error>
{/snippet}

<LocaleProvider {locale}>
	<Command.Root {...props} {items} bind:query bind:open>
		{#if inDialog}
			<input aria-label="Before" />
			<Command.Dialog>
				{#if trigger}<Command.Trigger>Open menu</Command.Trigger>{/if}
				<Command.Portal>
					<Command.Overlay />
					<Command.Content>
						{@render menu()}
						{#if close}<Dialog.Close>Close</Dialog.Close>{/if}
					</Command.Content>
				</Command.Portal>
			</Command.Dialog>
		{:else}
			{@render menu()}
		{/if}
	</Command.Root>
</LocaleProvider>
