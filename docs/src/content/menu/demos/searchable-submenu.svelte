<script lang="ts">
	import { Autocomplete, Menu } from '@human-kit/ui';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { listRow, popupList } from '../../demo-classes.js';

	const banks = [
		{ id: 'atlas', name: 'Atlas Bank' },
		{ id: 'banco-norte', name: 'Banco Norte' },
		{ id: 'cedar', name: 'Cedar Credit Union' },
		{ id: 'harbor', name: 'Harbor Savings' },
		{ id: 'meridian', name: 'Meridian Trust' },
		{ id: 'northwind', name: 'Northwind Bank' },
		{ id: 'pacific', name: 'Pacific First' },
		{ id: 'prosperity', name: 'Prosperity Bank' },
		{ id: 'prudential', name: 'Prudential Savings' },
		{ id: 'summit', name: 'Summit Federal' }
	];

	let bank = $state<(string | number)[]>(['atlas']);
	const bankName = $derived(banks.find((item) => item.id === bank[0])?.name ?? 'none');

	const itemClass =
		'flex cursor-default items-center px-2 py-1.5 text-sm text-neutral-900 outline-none ' +
		`${listRow.touch} ` +
		'data-highlighted:bg-neutral-100 ' +
		'dark:text-neutral-100 dark:data-highlighted:bg-neutral-800 ' +
		'forced-colors:data-highlighted:forced-color-adjust-none forced-colors:data-highlighted:bg-[Highlight] ' +
		'forced-colors:data-highlighted:text-[HighlightText]';
	const contentClass =
		'min-w-44 border border-neutral-200 bg-white p-1 shadow-md ' +
		'dark:border-neutral-800 dark:bg-neutral-900';
</script>

<div class="flex flex-col items-start gap-3">
	<Menu.Root>
		<Menu.Trigger
			class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white"
		>
			Account
		</Menu.Trigger>
		<Menu.Content class={contentClass}>
			<Menu.Item class={itemClass}>Profile</Menu.Item>
			<Menu.SubmenuRoot>
				<Menu.SubmenuTrigger class={itemClass + ' justify-between'}>
					Switch bank
					<ChevronRight class="ml-4 size-4" />
				</Menu.SubmenuTrigger>
				<!-- The Autocomplete brings its own padding, thus this panel has none. -->
				<Menu.Content
					aria-label="Switch bank"
					class="w-60 border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900 transition-opacity duration-100 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:opacity-0"
				>
					<Autocomplete.Root aria-label="Banks">
						<Autocomplete.Input
							placeholder="Search banks..."
							aria-label="Search banks"
							class="h-9 pointer-coarse:h-10 pointer-coarse:text-[16px] w-full border-b border-neutral-200 bg-transparent px-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 dark:border-neutral-800 dark:text-white dark:placeholder:text-neutral-400"
						/>
						<Autocomplete.List
							aria-label="Banks"
							selectionMode="single"
							selectionBehavior="replace"
							value={bank}
							onChange={(value) => (bank = Array.from(value))}
							class="max-h-56 overflow-auto p-1 {popupList.underSearch}"
						>
							{#each banks as item (item.id)}
								<Autocomplete.Item
									id={item.id}
									textValue={item.name}
									class="flex cursor-default items-center justify-between gap-2 px-2 py-1.5 {listRow.touch} text-sm text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 data-[pressed=true]:bg-neutral-200 dark:text-white dark:data-[focused=true]:bg-neutral-800 dark:data-[pressed=true]:bg-neutral-700 forced-colors:data-[focused=true]:forced-color-adjust-none forced-colors:data-[focused=true]:bg-[Highlight] forced-colors:data-[focused=true]:text-[HighlightText]"
								>
									{item.name}
									<Autocomplete.ItemIndicator />
								</Autocomplete.Item>
							{/each}
							<Autocomplete.Empty
								class="px-2 py-4 text-center text-sm text-neutral-500 dark:text-neutral-400"
							>
								No banks found
							</Autocomplete.Empty>
						</Autocomplete.List>
					</Autocomplete.Root>
				</Menu.Content>
			</Menu.SubmenuRoot>
			<Menu.Separator class="my-1 h-px bg-neutral-200 dark:bg-neutral-800" />
			<Menu.Item class={itemClass}>Sign out</Menu.Item>
		</Menu.Content>
	</Menu.Root>
	<p class="text-sm text-neutral-500 dark:text-neutral-400">Bank: {bankName}</p>
</div>
