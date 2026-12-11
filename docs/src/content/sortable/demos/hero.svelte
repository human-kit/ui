<script lang="ts">
	import { Sortable } from '@human-kit/ui';

	let steps = $state([
		{ id: 'plan', title: 'Plan the release' },
		{ id: 'write', title: 'Write the notes' },
		{ id: 'test', title: 'Test on a phone' },
		{ id: 'ship', title: 'Publish the version' }
	]);

	const itemClass =
		'flex h-11 cursor-grab items-center rounded-md border border-neutral-200 bg-white px-3 text-sm ' +
		'text-neutral-800 outline-none select-none data-[dragging=true]:opacity-40 ' +
		'data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 ' +
		'dark:data-[focus-visible=true]:outline-white';
</script>

<Sortable.Root class="w-full max-w-xs">
	<Sortable.List
		id="steps"
		label="Release steps"
		bind:items={steps}
		class="relative flex flex-col gap-2"
	>
		{#each steps as step (step.id)}
			<Sortable.Item id={step.id} class={itemClass}>{step.title}</Sortable.Item>
		{/each}
		<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
	</Sortable.List>
	<Sortable.Overlay
		class="flex cursor-grabbing items-center rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			{steps.find((step) => step.id === itemId)?.title}
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
