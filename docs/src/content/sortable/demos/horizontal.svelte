<script lang="ts">
	import { Sortable } from '@human-kit/ui';

	let tabs = $state(['Inbox', 'Drafts', 'Sent', 'Archive', 'Spam']);

	const itemClass =
		'flex h-9 shrink-0 cursor-grab items-center rounded-full border border-neutral-200 px-4 text-sm ' +
		'text-neutral-800 outline-none select-none data-[dragging=true]:opacity-40 ' +
		'data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:text-neutral-100 dark:data-[focus-visible=true]:outline-white';
</script>

<Sortable.Root class="w-full max-w-lg overflow-x-auto py-2">
	<Sortable.List
		id="folders"
		label="Folders"
		orientation="horizontal"
		bind:items={tabs}
		getItemKey={(tab) => tab}
		class="relative flex w-max gap-2 px-1"
	>
		{#each tabs as tab (tab)}
			<Sortable.Item id={tab} class={itemClass}>{tab}</Sortable.Item>
		{/each}
		<Sortable.DropIndicator class="w-0.5 -translate-x-1/2 rounded-full bg-blue-500" />
	</Sortable.List>
</Sortable.Root>
