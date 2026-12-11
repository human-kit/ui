<script lang="ts">
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import { Sortable } from '@human-kit/ui';

	let fields = $state([
		{ id: 'name', label: 'Name', visible: true },
		{ id: 'email', label: 'Email', visible: true },
		{ id: 'phone', label: 'Phone', visible: false },
		{ id: 'company', label: 'Company', visible: true }
	]);
</script>

<Sortable.Root class="w-full max-w-xs">
	<Sortable.List
		id="fields"
		label="Form fields"
		bind:items={fields}
		class="relative flex flex-col gap-2"
	>
		{#each fields as field (field.id)}
			<Sortable.Item
				id={field.id}
				label={field.label}
				class="flex h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white pr-3 text-sm text-neutral-800 data-[dragging=true]:opacity-40 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100"
			>
				<Sortable.Handle
					class="flex h-full w-8 cursor-grab items-center justify-center rounded-l-md text-neutral-400 outline-none hover:text-neutral-700 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-neutral-900 dark:hover:text-neutral-200 dark:data-[focus-visible=true]:outline-white"
				>
					<GripVertical class="size-4" aria-hidden="true" />
				</Sortable.Handle>
				<label class="flex flex-1 items-center justify-between gap-2">
					{field.label}
					<input type="checkbox" bind:checked={field.visible} class="size-4" />
				</label>
			</Sortable.Item>
		{/each}
		<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
	</Sortable.List>
</Sortable.Root>
