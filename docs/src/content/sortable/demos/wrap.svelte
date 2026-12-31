<script lang="ts">
	import { Sortable } from '@human-kit/ui';

	let fields = $state([
		'Patient',
		'Doctor',
		'Clinic',
		'Cycle day',
		'Protocol',
		'Follicles',
		'Next visit'
	]);

	const itemClass =
		'flex h-9 cursor-grab items-center rounded-full border border-neutral-200 bg-white px-4 text-sm ' +
		'text-neutral-800 outline-none select-none data-pressed:bg-neutral-100 dark:data-pressed:bg-neutral-800 ' +
		'data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'data-sortable-copy:shadow-lg dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100 ' +
		'dark:data-[focus-visible=true]:outline-white';

	// An item can go to another line, thus it moves on both axes: `--sortable-shift-x` and
	// `--sortable-shift-y`. In a keyboard drag it goes to its target with the drag variables.
	const motion =
		'translate-x-(--sortable-shift-x) translate-y-(--sortable-shift-y) ' +
		'data-[dragging=true]:translate-x-(--sortable-drag-x) data-[dragging=true]:translate-y-(--sortable-drag-y) ' +
		'in-data-[dragging=true]:transition-[translate] in-data-[dragging=true]:duration-200 ' +
		'motion-reduce:transition-none data-[dragging=true]:z-10 data-[dragging=true]:shadow-md ' +
		'data-[placeholder=true]:opacity-0 data-[placeholder=true]:translate-none!';
</script>

<Sortable.Root dropAnimation class="w-full max-w-xs">
	<!-- A new line makes the list taller: `--sortable-list-shift-y` is its room. -->
	<Sortable.List
		id="columns"
		label="Table columns"
		orientation="horizontal"
		bind:items={fields}
		getItemKey={(field) => field}
		class="flex flex-wrap gap-2 p-1 data-[dragging=true]:pb-[calc(0.25rem+max(0px,var(--sortable-list-shift-y,0px)))] data-[dragging=true]:transition-[padding] motion-reduce:transition-none"
	>
		{#each fields as field (field)}
			<Sortable.Item id={field} class="{itemClass} {motion}">{field}</Sortable.Item>
		{/each}
	</Sortable.List>
	<Sortable.Overlay class="cursor-grabbing" />
</Sortable.Root>
