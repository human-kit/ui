<script lang="ts">
	import { TransferList } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronsLeft from '@lucide/svelte/icons/chevrons-left';
	import ChevronsRight from '@lucide/svelte/icons/chevrons-right';

	type Person = { id: string; name: string };

	const people: Person[] = [
		{ id: 'ada', name: 'Ada Lovelace' },
		{ id: 'alan', name: 'Alan Turing' },
		{ id: 'barbara', name: 'Barbara Liskov' },
		{ id: 'edsger', name: 'Edsger Dijkstra' },
		{ id: 'grace', name: 'Grace Hopper' },
		{ id: 'katherine', name: 'Katherine Johnson' },
		{ id: 'margaret', name: 'Margaret Hamilton' },
		{ id: 'radia', name: 'Radia Perlman' }
	];

	let value = $state<(string | number)[]>([]);
	let availableQuery = $state('');
	let selectedQuery = $state('');

	const matches = (query: string) => (person: Person) =>
		query === '' || person.name.toLowerCase().includes(query.trim().toLowerCase());

	const listClass =
		'flex h-44 flex-col gap-0.5 overflow-y-auto border border-neutral-200 p-1 outline-none ' +
		'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:border-neutral-800 dark:focus-visible:outline-white';

	const itemClass =
		'group flex cursor-default items-center justify-between gap-2 px-2 py-1 text-sm text-neutral-900 outline-none select-none ' +
		'data-hovered:bg-neutral-100 data-focus-visible:bg-neutral-100 data-focus-visible:outline-solid ' +
		'data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'[--moved:var(--color-neutral-200)] data-moved:animate-[moved_600ms_ease-out] dark:[--moved:var(--color-neutral-700)] ' +
		'dark:text-white dark:data-hovered:bg-neutral-800 dark:data-focus-visible:bg-neutral-800 ' +
		'dark:data-focus-visible:outline-white';

	const inputClass =
		'mb-2 h-8 w-full border border-neutral-300 px-2 text-sm outline-none placeholder:text-neutral-500 ' +
		'focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 ' +
		'dark:text-neutral-200 dark:placeholder:text-neutral-400 dark:focus-visible:outline-white pointer-coarse:h-10';

	const buttonClass =
		'inline-flex size-8 items-center justify-center border border-neutral-200 text-sm ' +
		'text-neutral-700 transition-colors hover:bg-neutral-100 aria-disabled:cursor-not-allowed ' +
		'aria-disabled:opacity-40 aria-disabled:hover:bg-transparent outline-none focus-visible:outline-solid ' +
		'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-800 ' +
		'dark:focus-visible:outline-white pointer-coarse:size-10';
</script>

<TransferList.Root
	items={people}
	bind:value
	class="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-4"
>
	<div>
		<input
			class={inputClass}
			type="search"
			enterkeyhint="search"
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			placeholder="Filter…"
			aria-label="Filter available people"
			bind:value={availableQuery}
		/>
		<TransferList.Source label="Available" filter={matches(availableQuery)} class={listClass}>
			{#snippet children(person: Person)}
				<TransferList.Item item={person} class={itemClass}>
					{person.name}
					<Check class="invisible size-4 shrink-0 group-data-selected:visible" />
				</TransferList.Item>
			{/snippet}
		</TransferList.Source>
	</div>

	<div class="flex flex-col gap-2 pt-11">
		<TransferList.MoveSelected to="target" class={buttonClass}>
			<ChevronRight class="size-4 rtl:-scale-x-100" />
		</TransferList.MoveSelected>
		<TransferList.MoveAll to="target" class={buttonClass}>
			<ChevronsRight class="size-4 rtl:-scale-x-100" />
		</TransferList.MoveAll>
		<TransferList.MoveAll to="source" class={buttonClass}>
			<ChevronsLeft class="size-4 rtl:-scale-x-100" />
		</TransferList.MoveAll>
		<TransferList.MoveSelected to="source" class={buttonClass}>
			<ChevronLeft class="size-4 rtl:-scale-x-100" />
		</TransferList.MoveSelected>
	</div>

	<div>
		<input
			class={inputClass}
			type="search"
			enterkeyhint="search"
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			placeholder="Filter…"
			aria-label="Filter selected people"
			bind:value={selectedQuery}
		/>
		<TransferList.Target label="Selected" filter={matches(selectedQuery)} class={listClass}>
			{#snippet children(person: Person)}
				<TransferList.Item item={person} class={itemClass}>
					{person.name}
					<Check class="invisible size-4 shrink-0 group-data-selected:visible" />
				</TransferList.Item>
			{/snippet}
		</TransferList.Target>
	</div>

	<TransferList.Status />
</TransferList.Root>

<style>
	/* The rows that just arrived: a quiet background that goes away. */
	@keyframes -global-moved {
		from,
		30% {
			background-color: var(--moved);
		}
	}
</style>
