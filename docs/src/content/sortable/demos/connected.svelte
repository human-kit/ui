<script lang="ts">
	import { Sortable } from '@human-kit/ui';

	let todo = $state([
		{ id: 'logo', title: 'Draw the logo' },
		{ id: 'copy', title: 'Write the copy' },
		{ id: 'form', title: 'Build the form' }
	]);
	let done = $state([{ id: 'domain', title: 'Buy the domain' }]);

	// A list that takes the item grows by `--sortable-list-shift`, thus the room fits in it.
	const listClass =
		'flex min-h-32 flex-col gap-2 rounded-lg border border-neutral-200 p-2 ' +
		'data-[dragging=true]:pb-[calc(0.5rem+max(0px,var(--sortable-list-shift,0px)))] ' +
		'data-[dragging=true]:transition-[padding] motion-reduce:transition-none ' +
		'data-[drop-target=true]:border-blue-500 dark:border-neutral-800 dark:data-[drop-target=true]:border-blue-400';

	const itemClass =
		'flex h-10 cursor-grab items-center rounded-md bg-neutral-100 px-3 text-sm text-neutral-800 outline-none ' +
		'select-none data-pressed:bg-neutral-200 dark:data-pressed:bg-neutral-700 data-[focus-visible=true]:outline-solid ' +
		'data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:bg-neutral-800 dark:text-neutral-100 dark:data-[focus-visible=true]:outline-white';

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
	<section class="flex flex-col gap-2">
		<h3 id="connected-todo" class="text-sm font-medium text-neutral-900 dark:text-white">To do</h3>
		<Sortable.List id="todo" aria-labelledby="connected-todo" bind:items={todo} class={listClass}>
			{#each todo as task (task.id)}
				<Sortable.Item id={task.id} class="{itemClass} {motion}">{task.title}</Sortable.Item>
			{/each}
		</Sortable.List>
	</section>
	<section class="flex flex-col gap-2">
		<h3 id="connected-done" class="text-sm font-medium text-neutral-900 dark:text-white">Done</h3>
		<Sortable.List id="done" aria-labelledby="connected-done" bind:items={done} class={listClass}>
			{#each done as task (task.id)}
				<Sortable.Item id={task.id} class="{itemClass} {motion}">{task.title}</Sortable.Item>
			{/each}
		</Sortable.List>
	</section>
	<Sortable.Overlay
		class="flex cursor-grabbing items-center rounded-md bg-neutral-100 px-3 text-sm text-neutral-800 shadow-lg dark:bg-neutral-800 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			{[...todo, ...done].find((task) => task.id === itemId)?.title}
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
