<script lang="ts">
	import { ListBox } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import { listRow } from '../../demo-classes.js';

	const fruits = [
		{ id: 'apple', name: 'Apple' },
		{ id: 'banana', name: 'Banana' },
		{ id: 'cherry', name: 'Cherry' },
		{ id: 'grape', name: 'Grape' },
		{ id: 'orange', name: 'Orange' }
	];

	let value = $state<Iterable<string | number>>(['apple', 'cherry']);
</script>

<div class="flex w-full max-w-xs flex-col gap-3">
	<ListBox.Root
		selectionMode="multiple"
		selectionBehavior="toggle"
		bind:value
		aria-label="Fruits"
		class="w-full border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
	>
		{#each fruits as fruit (fruit.id)}
			<ListBox.Item
				id={fruit.id}
				class="group flex cursor-default items-center justify-between gap-2 px-2 py-1 {listRow.touch} text-sm text-neutral-900 outline-none data-[hovered=true]:bg-neutral-100 data-[pressed=true]:bg-neutral-200 data-[focus-visible=true]:bg-neutral-100 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:text-white dark:data-[hovered=true]:bg-neutral-800 dark:data-[pressed=true]:bg-neutral-700 dark:data-[focus-visible=true]:bg-neutral-800 dark:data-[focus-visible=true]:outline-white"
			>
				{fruit.name}
				<Check class="invisible size-4 shrink-0 group-data-[selected=true]:visible" />
			</ListBox.Item>
		{/each}
	</ListBox.Root>
	<p class="text-sm text-neutral-500 dark:text-neutral-400">{[...value].length} selected</p>
</div>
