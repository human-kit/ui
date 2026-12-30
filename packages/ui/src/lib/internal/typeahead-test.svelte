<script lang="ts">
	import ListBox from '../listbox/index.js';
	import { Menu } from '../menu/index.js';
	import { Menubar } from '../menubar/index.js';
	import { Select } from '../select/index.js';
	import Tree from '../tree/index.js';

	type Props = {
		kind: 'menu' | 'listbox' | 'select' | 'tree' | 'menubar';
		labels: string[];
	};

	let { kind, labels }: Props = $props();
</script>

{#if kind === 'menu'}
	<Menu.Root>
		<Menu.Trigger>Open</Menu.Trigger>
		<Menu.Content>
			{#each labels as label (label)}
				<Menu.Item value={label}>{label}</Menu.Item>
			{/each}
		</Menu.Content>
	</Menu.Root>
{:else if kind === 'listbox'}
	<ListBox.Root aria-label="Fruits" selectionMode="single" typeahead>
		{#each labels as label (label)}
			<ListBox.Item id={label} textValue={label}>{label}</ListBox.Item>
		{/each}
	</ListBox.Root>
{:else if kind === 'select'}
	<Select.Root aria-label="Fruit">
		<Select.Trigger>Choose</Select.Trigger>
		<Select.Popover>
			<Select.List>
				{#each labels as label (label)}
					<Select.Item id={label}>{label}</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>
{:else if kind === 'tree'}
	<Tree.Root aria-label="Fruits">
		{#each labels as label (label)}
			<Tree.Item id={label} title={label}>
				<Tree.Label>{label}</Tree.Label>
			</Tree.Item>
		{/each}
	</Tree.Root>
{:else}
	<Menubar.Root aria-label="Fruits">
		{#each labels as label (label)}
			<Menubar.Menu value={label}>
				<Menubar.Trigger>{label}</Menubar.Trigger>
				<Menubar.Content><Menubar.Item>New</Menubar.Item></Menubar.Content>
			</Menubar.Menu>
		{/each}
	</Menubar.Root>
{/if}
