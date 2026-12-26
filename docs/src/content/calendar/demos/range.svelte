<script lang="ts">
	import { Calendar } from '@human-kit/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let value = $state<{ start?: string; end?: string }>({});

	function isWeekend(date: string) {
		const day = new Date(`${date}T00:00:00Z`).getUTCDay();
		return day === 0 || day === 6;
	}
</script>

<div class="flex w-full flex-col items-center gap-3">
	<Calendar.Root
		bind:value
		selectionMode="range"
		isDateUnavailable={isWeekend}
		class="w-full max-w-[17.125rem] pointer-coarse:max-w-[20.625rem] border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900"
	>
		<div class="flex items-center justify-between gap-2 p-2">
			<Calendar.TriggerPrevious
				class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
			>
				<ChevronLeft class="size-4" />
			</Calendar.TriggerPrevious>
			<Calendar.Heading class="text-center text-sm font-medium text-neutral-900 dark:text-white" />
			<Calendar.TriggerNext
				class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
			>
				<ChevronRight class="size-4" />
			</Calendar.TriggerNext>
		</div>
		<Calendar.Grid
			class="border-separate border-spacing-x-0.5 border-spacing-y-1 pb-2 sm:border-spacing-1 sm:px-2 [&_table]:w-full [&_table]:table-fixed"
		>
			<Calendar.GridHeader>
				{#snippet children(day)}
					<Calendar.HeaderCell
						class="h-8 text-center text-xs font-medium text-neutral-500 dark:text-neutral-400"
					>
						{day}
					</Calendar.HeaderCell>
				{/snippet}
			</Calendar.GridHeader>
			<Calendar.GridBody>
				{#snippet children(date)}
					<Calendar.BodyCell
						{date}
						class="flex h-8 w-full pointer-coarse:h-10 items-center justify-center text-sm data-today:font-semibold data-today:underline data-today:underline-offset-4 text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 data-disabled:opacity-40 data-in-range:bg-neutral-100 data-outside-month:opacity-40 data-range-end:bg-neutral-900 data-range-end:text-white data-range-start:bg-neutral-900 data-range-start:text-white data-selected:bg-neutral-900 data-selected:text-white dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-in-range:bg-neutral-800 dark:data-range-end:bg-white dark:data-range-end:text-neutral-900 dark:data-range-start:bg-white dark:data-range-start:text-neutral-900 dark:data-selected:bg-white dark:data-selected:text-neutral-900"
					/>
				{/snippet}
			</Calendar.GridBody>
		</Calendar.Grid>
	</Calendar.Root>
</div>
