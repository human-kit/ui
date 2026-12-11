<script lang="ts">
	import { Sortable } from '@human-kit/ui';

	type Entry = { id: string; name: string; type: 'fruit' | 'vegetable'; disabled?: boolean };

	let pantry = $state<Entry[]>([
		{ id: 'apple', name: 'Apple', type: 'fruit' },
		{ id: 'carrot', name: 'Carrot', type: 'vegetable' },
		{ id: 'pear', name: 'Pear', type: 'fruit' },
		{ id: 'leek', name: 'Leek', type: 'vegetable', disabled: true },
		{ id: 'plum', name: 'Plum', type: 'fruit' }
	]);
	let bowl = $state<Entry[]>([]);

	const listClass =
		'relative flex min-h-40 flex-col gap-2 rounded-lg border border-neutral-200 p-2 ' +
		'data-[drop-target=true]:border-blue-500 data-[over=true]:not-[[data-drop-target]]:border-red-500 ' +
		'dark:border-neutral-800';

	const itemClass =
		'flex h-10 cursor-grab items-center justify-between rounded-md bg-neutral-100 px-3 text-sm text-neutral-800 ' +
		'outline-none select-none data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 ' +
		'data-[dragging=true]:opacity-40 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-neutral-900 dark:bg-neutral-800 dark:text-neutral-100 ' +
		'dark:data-[focus-visible=true]:outline-white';
</script>

<Sortable.Root class="grid w-full max-w-md grid-cols-2 gap-4">
	<div class="flex flex-col gap-2">
		<p class="text-sm font-medium text-neutral-900 dark:text-white">Pantry</p>
		<Sortable.List id="pantry" label="Pantry" bind:items={pantry} class={listClass}>
			{#each pantry as entry (entry.id)}
				<Sortable.Item id={entry.id} type={entry.type} disabled={entry.disabled} class={itemClass}>
					{entry.name}
					<span class="text-xs text-neutral-500">{entry.type}</span>
				</Sortable.Item>
			{/each}
			<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
		</Sortable.List>
	</div>
	<div class="flex flex-col gap-2">
		<p class="text-sm font-medium text-neutral-900 dark:text-white">
			Fruit bowl <span class="text-neutral-500">({bowl.length}/3)</span>
		</p>
		<Sortable.List
			id="bowl"
			label="Fruit bowl"
			bind:items={bowl}
			accepts={['fruit']}
			maxItems={3}
			class={listClass}
		>
			{#each bowl as entry (entry.id)}
				<Sortable.Item id={entry.id} type={entry.type} class={itemClass}>{entry.name}</Sortable.Item
				>
			{/each}
			<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
		</Sortable.List>
	</div>
</Sortable.Root>
