<script lang="ts">
	import { LocaleProvider } from '@human-kit/ui';
	import { DateRangePicker, type DateRangePickerRangeValue } from '@human-kit/ui/daterangepicker';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let value = $state<DateRangePickerRangeValue | null>(null);
	// A multi-month window (around the default view) so month navigation stays usable:
	// a bound narrower than one month would disable both Prev and Next.
	// The bounds follow today, so that the demo has days to select on every date.
	function daysFromToday(days: number) {
		const now = new Date();
		return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).toLocaleDateString(
			'sv-SE'
		);
	}
	const minValue = daysFromToday(-30);
	const maxValue = daysFromToday(120);
</script>

<!-- Column wrapper so the caption sits below the field, not beside it. -->
<div class="flex w-full max-w-md flex-col gap-2">
	<LocaleProvider locale="en-US">
		<DateRangePicker.Root bind:value {minValue} {maxValue} class="group w-80 max-w-full space-y-2">
			<div
				class="flex min-h-8 items-center gap-1 border border-neutral-300 bg-white px-1.5 transition-colors pointer-coarse:min-h-10 group-data-[focus-within=true]:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:group-data-[focus-within=true]:border-white"
			>
				<!-- The two dates are on one line, or on one line each when the phone or its text size has no
				     room. The button stays at the side of both. -->
				<div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 py-1">
					<div class="flex items-center gap-1">
						<DateRangePicker.Input
							part="start"
							aria-label="Start date"
							class="flex items-center gap-0.5 text-sm text-neutral-900 dark:text-white"
						/>
						<span class="text-sm text-neutral-400" aria-hidden="true">–</span>
					</div>
					<DateRangePicker.Input
						part="end"
						aria-label="End date"
						class="flex items-center gap-0.5 text-sm text-neutral-900 dark:text-white"
					/>
				</div>
				<DateRangePicker.Trigger
					class="touch-target inline-flex size-5 shrink-0 items-center justify-center text-neutral-500 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 pointer-coarse:-me-1.5 pointer-coarse:size-10 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<CalendarIcon class="size-3.5 pointer-coarse:size-4" />
				</DateRangePicker.Trigger>
			</div>
			<DateRangePicker.Popover
				class="mt-1 border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
			>
				<DateRangePicker.Calendar
					class="w-[17rem] max-w-[calc(100vw-1rem)] pointer-coarse:w-[20.5rem]"
				>
					<div class="flex items-center justify-between gap-2 p-2">
						<DateRangePicker.TriggerPrevious
							class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
						>
							<ChevronLeft class="size-4" />
						</DateRangePicker.TriggerPrevious>
						<DateRangePicker.Heading
							class="text-center text-sm font-medium text-neutral-900 dark:text-white"
						/>
						<DateRangePicker.TriggerNext
							class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
						>
							<ChevronRight class="size-4" />
						</DateRangePicker.TriggerNext>
					</div>
					<DateRangePicker.Grid
						class="border-separate border-spacing-1 px-2 pb-2 [&_table]:w-full [&_table]:table-fixed"
					>
						<DateRangePicker.GridHeader>
							{#snippet children(dayLabel: string)}
								<DateRangePicker.HeaderCell
									class="h-8 text-center text-xs font-medium text-neutral-500 dark:text-neutral-400"
								>
									{dayLabel}
								</DateRangePicker.HeaderCell>
							{/snippet}
						</DateRangePicker.GridHeader>
						<DateRangePicker.GridBody>
							{#snippet children(date: string)}
								<DateRangePicker.BodyCell
									{date}
									class="flex h-8 w-full pointer-coarse:h-10 items-center justify-center text-sm data-today:font-semibold data-today:underline data-today:underline-offset-4 text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-40 data-[in-range=true]:bg-neutral-100 data-[range-end=true]:bg-neutral-900 data-[range-end=true]:text-white data-[range-start=true]:bg-neutral-900 data-[range-start=true]:text-white dark:text-white dark:hover:bg-neutral-800 dark:data-[in-range=true]:bg-neutral-800 dark:data-[range-end=true]:bg-white dark:data-[range-end=true]:text-neutral-900 dark:data-[range-start=true]:bg-white dark:data-[range-start=true]:text-neutral-900"
								/>
							{/snippet}
						</DateRangePicker.GridBody>
					</DateRangePicker.Grid>
				</DateRangePicker.Calendar>
			</DateRangePicker.Popover>
		</DateRangePicker.Root>
	</LocaleProvider>

	<p class="text-sm text-neutral-500 dark:text-neutral-400">
		Selectable range: {minValue} → {maxValue}
	</p>
</div>
