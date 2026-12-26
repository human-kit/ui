<script lang="ts">
	import { Sortable } from '@human-kit/ui';

	let tabs = $state(['Inbox', 'Drafts', 'Sent', 'Archive', 'Spam']);

	const itemClass =
		'flex h-9 shrink-0 cursor-grab items-center rounded-full border border-neutral-200 bg-white px-4 text-sm ' +
		'text-neutral-800 outline-none select-none data-pressed:bg-neutral-100 dark:data-pressed:bg-neutral-800 ' +
		'data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100 dark:data-[focus-visible=true]:outline-white';

	// The other items make room with `--sortable-shift`. In a keyboard drag the item goes to its
	// target with `--sortable-drag-x` and `--sortable-drag-y`. The transition is on only during
	// a drag: at the drop the shifts go away at once, and `dropAnimation` slides the items. With the
	// overlay, the item of a pointer drag is a placeholder: it stays at its place, hidden.
	const motion =
		'translate-x-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) ' +
		'data-[dragging=true]:translate-y-(--sortable-drag-y) in-data-[dragging=true]:transition-[translate] ' +
		'in-data-[dragging=true]:duration-200 motion-reduce:transition-none data-[dragging=true]:z-10 ' +
		'data-[dragging=true]:shadow-md data-[dragging=true]:ring-2 data-[dragging=true]:ring-neutral-900/20 dark:data-[dragging=true]:ring-white/25 data-[dragging=true]:bg-neutral-100 dark:data-[dragging=true]:bg-neutral-800 ' +
		'data-[placeholder=true]:opacity-0 ' +
		'data-[placeholder=true]:translate-none!';
</script>

<Sortable.Root dropAnimation class="w-full max-w-lg overflow-x-auto py-2">
	<Sortable.List
		id="folders"
		label="Folders"
		orientation="horizontal"
		bind:items={tabs}
		getItemKey={(tab) => tab}
		class="flex w-max gap-2 px-1"
	>
		{#each tabs as tab (tab)}
			<Sortable.Item id={tab} class="{itemClass} {motion}">{tab}</Sortable.Item>
		{/each}
	</Sortable.List>
	<Sortable.Overlay
		class="flex cursor-grabbing items-center rounded-full border border-neutral-300 bg-white px-4 text-sm text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			{itemId}
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
