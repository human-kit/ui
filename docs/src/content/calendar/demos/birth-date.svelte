<script lang="ts">
	import { Calendar } from '@human-kit/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let value = $state('');

	// The last day that a birth date can have is today. The list of years ends there.
	const maxValue = new Date().toLocaleDateString('sv-SE');

	const nav =
		'inline-flex size-10 items-center justify-center text-neutral-600 outline-none transition-colors data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-focus-visible:ring-2 data-focus-visible:ring-neutral-900 data-disabled:opacity-40 dark:text-neutral-300 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:ring-white';
	const heading =
		'group inline-flex h-10 items-center gap-1 px-2 text-sm font-medium text-neutral-900 outline-none transition-colors data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-focus-visible:ring-2 data-focus-visible:ring-neutral-900 dark:text-white dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:ring-white';
	// Three marks that do not hide each other: the filled cell is the selected one, the outline is the
	// month or the year that the heading shows, and the underline is today.
	const cell =
		'flex h-10 w-full items-center justify-center border border-transparent text-sm text-neutral-900 outline-none transition-colors hover:bg-neutral-100 data-current:border-neutral-400 data-current:font-semibold data-today:underline data-today:underline-offset-4 data-focus-visible:ring-2 data-focus-visible:ring-inset data-focus-visible:ring-neutral-900 data-disabled:pointer-events-none data-disabled:opacity-40 data-selected:bg-neutral-900 data-selected:text-white dark:text-white dark:hover:bg-neutral-800 dark:data-current:border-neutral-500 dark:data-focus-visible:ring-white dark:data-selected:bg-white dark:data-selected:text-neutral-900';
</script>

<div class="flex flex-col items-center gap-3">
	<Calendar.Root
		bind:value
		{maxValue}
		aria-label="Birth date"
		class="w-[20.5rem] border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900"
	>
		<div class="flex items-center justify-between gap-1 p-2 [&_h2]:m-0">
			<Calendar.TriggerPrevious class={nav}><ChevronLeft class="size-4" /></Calendar.TriggerPrevious
			>
			<div class="flex items-center">
				<Calendar.ViewTrigger target="month" class={heading}>
					{#snippet children({ label })}
						{label}
						<ChevronDown
							class="size-3.5 text-neutral-500 transition-transform group-data-open:rotate-180 motion-reduce:transition-none"
						/>
					{/snippet}
				</Calendar.ViewTrigger>
				<Calendar.ViewTrigger target="year" class={heading}>
					{#snippet children({ label })}
						{label}
						<ChevronDown
							class="size-3.5 text-neutral-500 transition-transform group-data-open:rotate-180 motion-reduce:transition-none"
						/>
					{/snippet}
				</Calendar.ViewTrigger>
			</div>
			<Calendar.TriggerNext class={nav}><ChevronRight class="size-4" /></Calendar.TriggerNext>
		</div>
		<!-- One fixed height for the three views, so the calendar never moves under the finger. -->
		<div class="h-[19.25rem] px-2 pb-2">
			<Calendar.Grid
				class="calendar-view h-full [&_table]:border-separate [&_table]:border-spacing-1 [&_td]:border-0 [&_td]:p-0 [&_th]:border-0 [&_th]:p-0"
			>
				<Calendar.GridHeader>
					{#snippet children(day)}
						<Calendar.HeaderCell
							class="h-8 w-10 text-center text-xs font-medium text-neutral-500 dark:text-neutral-400"
						>
							{day}
						</Calendar.HeaderCell>
					{/snippet}
				</Calendar.GridHeader>
				<Calendar.GridBody>
					{#snippet children(date)}
						<Calendar.BodyCell
							{date}
							class="inline-flex size-10 items-center justify-center align-middle text-sm text-neutral-900 outline-none transition-colors hover:bg-neutral-100 data-focus-visible:ring-2 data-focus-visible:ring-neutral-900 data-selected:bg-neutral-900 data-selected:text-white data-today:font-semibold data-today:underline data-today:underline-offset-4 data-unavailable:pointer-events-none data-unavailable:opacity-40 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-focus-visible:ring-white dark:data-selected:bg-white dark:data-selected:text-neutral-900"
						/>
					{/snippet}
				</Calendar.GridBody>
			</Calendar.Grid>
			<Calendar.YearGrid
				class="calendar-view scroll-fade-y h-full [&_table]:w-full [&_table]:border-separate [&_table]:border-spacing-1 [&_td]:border-0 [&_td]:p-0"
				cellClass={cell}
			/>
			<Calendar.MonthGrid
				class="calendar-view h-full [&_table]:h-full [&_table]:w-full [&_table]:border-separate [&_table]:border-spacing-1 [&_td]:border-0 [&_td]:p-0"
				cellClass="{cell} h-full"
			/>
		</div>
	</Calendar.Root>

	<p class="text-sm text-neutral-500 dark:text-neutral-400">Birth date: {value || 'none'}</p>
</div>
