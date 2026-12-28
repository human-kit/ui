<script lang="ts">
	import Icon from '../icon.svelte';
	import { Menu } from '../../menu/index.js';
	import Items from './items.svelte';
	import type { GridMenuItem } from './index.js';

	let { items, run }: { items: GridMenuItem[]; run: (item: GridMenuItem) => void } = $props();
	/** A menu with no check and no sign keeps no room for one. */
	const marked = $derived(items.some((item) => item.checked !== undefined || item.icon));
</script>

{#each items as item, i (item.id)}
	{#if item.separator && i}
		<Menu.Separator class="hkg-line" />
	{/if}
	{#if item.items}
		<Menu.SubmenuRoot>
			<Menu.SubmenuTrigger class="hkg-item" disabled={item.disabled} data-item={item.id}>
				{#if marked}<span class="hkg-mark" aria-hidden="true"></span>{/if}
				<span class="hkg-grow">{item.label}</span>
				<span class="hkg-more" aria-hidden="true"><Icon name="next" /></span>
			</Menu.SubmenuTrigger>
			<Menu.Content class="hkg-menu" aria-label={item.label}>
				<Items items={item.items} {run} />
			</Menu.Content>
		</Menu.SubmenuRoot>
	{:else if item.checked !== undefined}
		<Menu.CheckboxItem
			class="hkg-item"
			checked={item.checked}
			disabled={item.disabled}
			closeOnSelect
			onCheckedChange={() => run(item)}
			data-item={item.id}
		>
			<span class="hkg-mark" aria-hidden="true">{item.checked ? '✓' : ''}</span>
			<span class="hkg-grow">{item.label}</span>
		</Menu.CheckboxItem>
	{:else}
		<Menu.Item
			class="hkg-item"
			disabled={item.disabled}
			onAction={() => run(item)}
			data-item={item.id}
		>
			{#if marked}<span class="hkg-mark" aria-hidden="true">{item.icon ?? ''}</span>{/if}
			<span class="hkg-grow">{item.label}</span>
		</Menu.Item>
	{/if}
{/each}
