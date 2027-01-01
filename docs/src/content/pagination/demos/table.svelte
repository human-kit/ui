<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { LocaleProvider, Pagination, Select, Table } from '@human-kit/ui';
	import { listRow, popupList } from '../../demo-classes.js';

	const orders = Array.from({ length: 47 }, (_, index) => ({
		id: `A-${1001 + index}`,
		customer: ['Ada', 'Grace', 'Alan', 'Edsger'][index % 4],
		total: 20 + ((index * 37) % 180)
	}));

	const sizes = [5, 10, 20].map((size) => ({ id: size, label: `${size}` }));

	let page = $state(1);
	let pageSize = $state(5);
	const rows = $derived(orders.slice((page - 1) * pageSize, page * pageSize));

	const cellClass = 'h-10 px-3 text-sm font-normal text-neutral-900 dark:text-white';
	const stepClass =
		'inline-flex h-8 pointer-coarse:h-10 items-center border border-neutral-300 px-3 text-sm text-neutral-900 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 data-disabled:opacity-40 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white';
</script>

<LocaleProvider locale="en-US">
	<div class="w-full max-w-lg">
		<!-- The last page has fewer rows. The box keeps the height, so Next stays under the pointer. -->
		<div
			class="border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
			style:min-height="calc({pageSize + 1} * 2.5rem + 2px)"
		>
			<Table.Root aria-label="Orders" class="w-full">
				<Table.Header>
					<Table.Row>
						{#each ['Order', 'Customer', 'Total'] as label (label)}
							<Table.Column id={label} rowHeader={label === 'Order'} textValue={label}>
								<Table.ColumnHeaderCell
									class="{cellClass} {label === 'Total' ? 'text-end' : 'text-start'}"
								>
									{label}
								</Table.ColumnHeaderCell>
							</Table.Column>
						{/each}
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each rows as order (order.id)}
						<Table.Row id={order.id} class="border-t border-neutral-200 dark:border-neutral-800">
							<Table.Cell class="{cellClass} text-start">{order.id}</Table.Cell>
							<Table.Cell class={cellClass}>{order.customer}</Table.Cell>
							<Table.Cell class="{cellClass} text-end tabular-nums">${order.total}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>

		<Pagination.Root
			bind:page
			bind:pageSize
			total={orders.length}
			class="mt-3 flex flex-wrap items-center justify-between gap-3"
		>
			{#snippet children({ setPageSize })}
				<Select.Root items={sizes} value={pageSize} onChange={(size) => setPageSize(Number(size))}>
					<div class="flex items-center gap-2">
						<Select.Label class="text-sm text-neutral-600 dark:text-neutral-300">Rows</Select.Label>
						<Select.Trigger class="{stepClass} w-16 justify-between">
							<Select.Value />
							<ChevronDown class="size-4 text-neutral-500" />
						</Select.Trigger>
					</div>
					<Select.Popover
						class="mt-1 w-(--trigger-width) border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
					>
						<Select.List class="outline-none {popupList.touch}">
							{#each sizes as size (size.id)}
								<Select.Item
									id={size.id}
									class="flex h-8 {listRow.touch} cursor-default items-center px-2 text-sm tabular-nums text-neutral-900 outline-none data-focused:bg-neutral-100 {listRow.press} data-selected:font-medium dark:text-white dark:data-focused:bg-neutral-800 forced-colors:data-focused:forced-color-adjust-none forced-colors:data-focused:bg-[Highlight] forced-colors:data-focused:text-[HighlightText]"
								>
									{size.label}
								</Select.Item>
							{/each}
						</Select.List>
					</Select.Popover>
				</Select.Root>
				<Pagination.Status class="text-sm tabular-nums text-neutral-600 dark:text-neutral-300">
					{#snippet children({ from, to, total })}{from}–{to} of {total}{/snippet}
				</Pagination.Status>
				<div class="flex gap-2">
					<Pagination.Previous class={stepClass}>Previous</Pagination.Previous>
					<Pagination.Next class={stepClass}>Next</Pagination.Next>
				</div>
			{/snippet}
		</Pagination.Root>
	</div>
</LocaleProvider>
