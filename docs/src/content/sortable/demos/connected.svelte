<script lang="ts">
	import { Sortable } from '@human-kit/ui';

	let todo = $state([
		{ id: 'logo', title: 'Draw the logo' },
		{ id: 'copy', title: 'Write the copy' },
		{ id: 'form', title: 'Build the form' }
	]);
	let done = $state([{ id: 'domain', title: 'Buy the domain' }]);

	const listClass =
		'relative flex min-h-32 flex-col gap-2 rounded-lg border border-neutral-200 p-2 ' +
		'data-[drop-target=true]:border-blue-500 dark:border-neutral-800 dark:data-[drop-target=true]:border-blue-400';

	const itemClass =
		'flex h-10 cursor-grab items-center rounded-md bg-neutral-100 px-3 text-sm text-neutral-800 outline-none ' +
		'select-none data-[dragging=true]:opacity-40 data-[focus-visible=true]:outline-solid ' +
		'data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:bg-neutral-800 dark:text-neutral-100 dark:data-[focus-visible=true]:outline-white';
</script>

<Sortable.Root class="grid w-full max-w-md grid-cols-2 gap-4">
	<section class="flex flex-col gap-2">
		<h3 id="connected-todo" class="text-sm font-medium text-neutral-900 dark:text-white">To do</h3>
		<Sortable.List id="todo" aria-labelledby="connected-todo" bind:items={todo} class={listClass}>
			{#each todo as task (task.id)}
				<Sortable.Item id={task.id} class={itemClass}>{task.title}</Sortable.Item>
			{/each}
			<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
		</Sortable.List>
	</section>
	<section class="flex flex-col gap-2">
		<h3 id="connected-done" class="text-sm font-medium text-neutral-900 dark:text-white">Done</h3>
		<Sortable.List id="done" aria-labelledby="connected-done" bind:items={done} class={listClass}>
			{#each done as task (task.id)}
				<Sortable.Item id={task.id} class={itemClass}>{task.title}</Sortable.Item>
			{/each}
			<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
		</Sortable.List>
	</section>
</Sortable.Root>
