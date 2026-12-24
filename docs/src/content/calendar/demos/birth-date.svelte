<script lang="ts">
	import { Calendar } from '@human-kit/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let value = $state('');

	// The last day that a birth date can have is today. The list of years ends there.
	const maxValue = new Date().toLocaleDateString('sv-SE');

	const nav =
		'inline-flex size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 data-disabled:opacity-40 dark:text-neutral-300';
	const heading =
		'group inline-flex h-10 items-center gap-1 px-1 sm:px-2 text-sm font-medium text-neutral-900 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:text-white';
	// Three marks that do not hide each other: the filled cell is the selected one, the outline is the
	// month or the year that the heading shows, and the underline is today.
	const cell =
		'flex w-full items-center justify-center border border-transparent text-sm text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 data-current:border-neutral-400 data-current:font-semibold data-today:underline data-today:underline-offset-4 data-disabled:pointer-events-none data-disabled:opacity-40 data-selected:bg-neutral-900 data-selected:text-white dark:data-selected:bg-white dark:data-selected:text-neutral-900 dark:text-white dark:data-current:border-neutral-500';
</script>

<div class="flex w-full flex-col items-center gap-3">
	<Calendar.Root
		bind:value
		{maxValue}
		aria-label="Birth date"
		class="group/calendar w-full max-w-[20.625rem] border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900"
	>
		<div class="flex items-center justify-between py-2 sm:gap-1 sm:px-2">
			<Calendar.TriggerPrevious class={nav}
				><ChevronLeft class="size-4 rtl:-scale-x-100" /></Calendar.TriggerPrevious
			>
			<div class="flex min-w-0 flex-wrap items-center justify-center">
				<Calendar.ViewTrigger target="month" class={heading}>
					{#snippet children({ label })}
						{label}
						<ChevronDown
							class="size-3.5 text-neutral-500 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-open:rotate-180 group-has-data-focus-visible/calendar:transition-none motion-reduce:transition-none"
						/>
					{/snippet}
				</Calendar.ViewTrigger>
				<Calendar.ViewTrigger target="year" class={heading}>
					{#snippet children({ label })}
						{label}
						<ChevronDown
							class="size-3.5 text-neutral-500 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-open:rotate-180 group-has-data-focus-visible/calendar:transition-none motion-reduce:transition-none"
						/>
					{/snippet}
				</Calendar.ViewTrigger>
			</div>
			<Calendar.TriggerNext class={nav}
				><ChevronRight class="size-4 rtl:-scale-x-100" /></Calendar.TriggerNext
			>
		</div>
		<!-- One fixed height for the three views, so the calendar never moves under the finger. A phone
		     has the width for seven columns of 40 px with a small gap and no padding. -->
		<div class="h-[19.25rem] pb-2 sm:px-2">
			<Calendar.Grid
				class="calendar-view h-full [&_table]:w-full [&_table]:table-fixed [&_table]:border-separate [&_table]:border-spacing-x-0.5 [&_table]:border-spacing-y-1 sm:[&_table]:border-spacing-1"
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
							class="flex h-10 w-full items-center justify-center text-sm text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 data-today:font-semibold data-today:underline data-today:underline-offset-4 data-selected:bg-neutral-900 data-selected:text-white dark:data-selected:bg-white dark:data-selected:text-neutral-900 dark:text-white data-unavailable:pointer-events-none data-unavailable:opacity-40"
						/>
					{/snippet}
				</Calendar.GridBody>
			</Calendar.Grid>
			<Calendar.YearGrid
				class="calendar-view scroll-fade-y h-full [&_table]:w-full [&_table]:border-separate [&_table]:border-spacing-x-0.5 [&_table]:border-spacing-y-1 sm:[&_table]:border-spacing-1"
				cellClass="{cell} h-10"
			/>
			<Calendar.MonthGrid
				class="calendar-view h-full [&_table]:w-full [&_table]:border-separate [&_table]:border-spacing-x-0.5 [&_table]:border-spacing-y-1 sm:[&_table]:border-spacing-1"
				cellClass="{cell} h-[4.375rem]"
			/>
		</div>
	</Calendar.Root>

	<p class="text-sm text-neutral-500 dark:text-neutral-400">Birth date: {value || 'none'}</p>
</div>
