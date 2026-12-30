<script lang="ts">
	import { ListBox, ScrollArea } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import { listRow } from '../../demo-classes.js';

	const items = Array.from({ length: 5000 }, (_, index) => ({
		id: index + 1,
		name: `Patient ${index + 1}`
	}));

	let list = $state<HTMLElement>();
</script>

<ScrollArea.Root
	viewport={list}
	class="w-64 max-w-full border border-neutral-200 dark:border-neutral-800"
>
	<ListBox.Root
		bind:element={list}
		{items}
		getItemKey={(item) => item.id}
		virtualizer={{}}
		aria-label="Patients"
		class="flex max-h-64 pointer-coarse:max-h-[16.5rem] [scrollbar-width:none] flex-col overflow-y-auto p-1 outline-none"
	>
		{#snippet children(item: { id: number; name: string })}
			<ListBox.Item
				id={item.id}
				textValue={item.name}
				class="group flex cursor-default items-center justify-between gap-2 px-2 py-1 {listRow.touch} text-sm text-neutral-900 outline-none data-[hovered=true]:bg-neutral-100 data-[focus-visible=true]:bg-neutral-100 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:text-white dark:data-[hovered=true]:bg-neutral-800 dark:data-[focus-visible=true]:bg-neutral-800 dark:data-[focus-visible=true]:outline-white {listRow.press} {listRow.forced}"
			>
				{item.name}
				<Check class="invisible size-4 shrink-0 group-data-[selected=true]:visible" />
			</ListBox.Item>
		{/snippet}
	</ListBox.Root>
	<ScrollArea.Scrollbar class="w-2.5 p-0.5 transition-opacity duration-200">
		<ScrollArea.Thumb
			class="relative pointer-coarse:after:absolute pointer-coarse:after:inset-y-0 pointer-coarse:after:-start-5 pointer-coarse:after:-end-0.5 rounded-full bg-neutral-400 dark:bg-neutral-600"
		/>
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
