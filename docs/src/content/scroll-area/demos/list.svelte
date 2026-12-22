<script lang="ts">
	import { ListBox, ScrollArea } from '@human-kit/ui';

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
		class="flex max-h-64 [scrollbar-width:none] flex-col overflow-y-auto p-1 outline-none"
	>
		{#snippet children(item: { id: number; name: string })}
			<ListBox.Item
				id={item.id}
				textValue={item.name}
				class="px-3 py-1.5 text-sm text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white dark:text-white dark:data-[focused=true]:bg-neutral-800 dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-black"
			>
				{item.name}
			</ListBox.Item>
		{/snippet}
	</ListBox.Root>
	<ScrollArea.Scrollbar class="w-2.5 p-0.5 transition-opacity duration-200 pointer-coarse:w-5">
		<ScrollArea.Thumb class="rounded-full bg-neutral-400 dark:bg-neutral-600" />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
