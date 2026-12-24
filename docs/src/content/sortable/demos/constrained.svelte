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

	// A list that takes the item grows by `--sortable-list-shift`, thus the room fits in it.
	const listClass =
		'flex min-h-40 flex-col gap-2 rounded-lg border border-neutral-200 p-2 ' +
		'data-[dragging=true]:pb-[calc(0.5rem+max(0px,var(--sortable-list-shift,0px)))] ' +
		'data-[dragging=true]:transition-[padding] motion-reduce:transition-none ' +
		'data-[drop-target=true]:border-blue-500 data-[over=true]:not-[[data-drop-target]]:border-red-500 ' +
		'dark:border-neutral-800';

	const itemClass =
		'flex h-10 cursor-grab items-center justify-between rounded-md bg-neutral-100 px-3 text-sm text-neutral-800 ' +
		'outline-none select-none data-pressed:bg-neutral-200 dark:data-pressed:bg-neutral-700 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 ' +
		'data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-neutral-900 dark:bg-neutral-800 dark:text-neutral-100 ' +
		'dark:data-[focus-visible=true]:outline-white';

	// The other items make room with `--sortable-shift`. In a keyboard drag the item goes to its
	// target with `--sortable-drag-x` and `--sortable-drag-y`. The transition is on only during
	// a drag: at the drop the shifts go away at once, and `dropAnimation` slides the items. With the
	// overlay, the item of a pointer drag is a placeholder: it stays at its place, hidden.
	const motion =
		'translate-y-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) ' +
		'data-[dragging=true]:translate-y-(--sortable-drag-y) in-data-[dragging=true]:transition-[translate] ' +
		'in-data-[dragging=true]:duration-200 motion-reduce:transition-none data-[dragging=true]:z-10 ' +
		'data-[dragging=true]:shadow-md data-[dragging=true]:ring-2 data-[dragging=true]:ring-neutral-900/20 dark:data-[dragging=true]:ring-white/25 data-[dragging=true]:bg-neutral-200 dark:data-[dragging=true]:bg-neutral-700 ' +
		'data-[placeholder=true]:opacity-0 ' +
		'data-[placeholder=true]:translate-none!';
</script>

<Sortable.Root dropAnimation class="grid w-full max-w-md grid-cols-2 gap-4">
	<div class="flex flex-col gap-2">
		<p class="text-sm font-medium text-neutral-900 dark:text-white">Pantry</p>
		<Sortable.List id="pantry" label="Pantry" bind:items={pantry} class={listClass}>
			{#each pantry as entry (entry.id)}
				<Sortable.Item
					id={entry.id}
					type={entry.type}
					disabled={entry.disabled}
					class="{itemClass} {motion}"
				>
					{entry.name}
					<span class="text-xs text-neutral-500 dark:text-neutral-400">{entry.type}</span>
				</Sortable.Item>
			{/each}
		</Sortable.List>
	</div>
	<div class="flex flex-col gap-2">
		<p class="text-sm font-medium text-neutral-900 dark:text-white">
			Fruit bowl <span class="text-neutral-500 dark:text-neutral-400">({bowl.length}/3)</span>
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
				<Sortable.Item id={entry.id} type={entry.type} class="{itemClass} {motion}"
					>{entry.name}</Sortable.Item
				>
			{/each}
		</Sortable.List>
	</div>
	<!-- The overlay turns red over a list that refuses the item: a drop there is a cancel. -->
	<Sortable.Overlay
		class="flex cursor-grabbing items-center justify-between rounded-md border border-red-500 bg-neutral-100 px-3 text-sm text-neutral-800 shadow-lg data-[can-drop=true]:border-transparent dark:bg-neutral-800 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			{@const entry = [...pantry, ...bowl].find((candidate) => candidate.id === itemId)}
			{entry?.name}
			<span class="text-xs text-neutral-500 dark:text-neutral-400">{entry?.type}</span>
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
