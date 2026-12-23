<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { LocaleProvider } from '@human-kit/ui';
	import { DateRangePicker, type DateRangePickerRangeValue } from '@human-kit/ui/daterangepicker';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import PickerSheet from '../../picker-sheet.svelte';

	let value = $state<DateRangePickerRangeValue | null>(null);

	// Two months side by side need ~460px; a phone has less than that, so the
	// second month would be clipped. Drop to a single month below `sm`.
	const isWide = new MediaQuery('min-width: 640px', true);

	// A phone shows the panel as a sheet. The panel is closed when the page loads, so the page does
	// not move when the browser knows the answer.
	const phone = new MediaQuery(
		'(pointer: coarse) and (max-width: 40rem), (pointer: coarse) and (max-height: 30rem)'
	);
	let open = $state(false);
	// A start with no end is not a range yet, so Done waits for the end.
	let needsEnd = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);

	const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
	const shortDate = (date: string) => dates.format(new Date(`${date}T00:00:00Z`));
</script>

{#snippet panel()}
	<DateRangePicker.Calendar
		visibleMonths={isWide.current && !phone.current ? 2 : 1}
		class={phone.current
			? 'w-full'
			: 'w-[17rem] max-w-[calc(100vw-1rem)] sm:w-[34rem] pointer-coarse:w-[20.5rem] sm:pointer-coarse:w-[41rem]'}
	>
		{#snippet children({ range, isPickingEnd })}
			{#if phone.current}
				<!-- The two ends of the range. The line marks the end that the next press sets. -->
				<div
					class="grid grid-cols-2 px-4 pb-2"
					{@attach () => {
						needsEnd = isPickingEnd;
						return () => (needsEnd = false);
					}}
				>
					{#each [{ label: 'Start', date: range?.start, active: !isPickingEnd }, { label: 'End', date: range?.end, active: isPickingEnd }] as end (end.label)}
						<div
							class={[
								'border-b-2 py-1 transition-colors duration-150',
								end.active
									? 'border-neutral-900 dark:border-white'
									: 'border-neutral-200 dark:border-neutral-800'
							]}
						>
							<div class="text-xs text-neutral-500 dark:text-neutral-400">{end.label}</div>
							<div class="text-base text-neutral-900 tabular-nums dark:text-white">
								{end.date ? shortDate(end.date) : end.active ? 'Select a date' : '–'}
							</div>
						</div>
					{/each}
				</div>
			{/if}
			<div class="flex items-center justify-between gap-2 p-2">
				<DateRangePicker.TriggerPrevious
					class="inline-flex size-8 pointer-coarse:size-11 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<ChevronLeft class="size-4" />
				</DateRangePicker.TriggerPrevious>
				<DateRangePicker.Heading
					class="text-center text-sm font-medium text-neutral-900 dark:text-white"
				/>
				<DateRangePicker.TriggerNext
					class="inline-flex size-8 pointer-coarse:size-11 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<ChevronRight class="size-4" />
				</DateRangePicker.TriggerNext>
			</div>
			<!-- flex lays the two visible months side by side instead of stacked. -->
			<DateRangePicker.Grid
				class="flex items-start gap-4 border-separate border-spacing-1 px-2 pb-2 pointer-coarse:border-spacing-x-0 *:flex-1 [&_table]:w-full [&_table]:table-fixed"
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
							class="flex h-8 w-full pointer-coarse:h-11 items-center justify-center text-sm data-today:font-semibold data-today:underline data-today:underline-offset-4 text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-40 data-[in-range=true]:bg-neutral-100 data-[range-end=true]:bg-neutral-900 data-[range-end=true]:text-white data-[range-start=true]:bg-neutral-900 data-[range-start=true]:text-white dark:text-white dark:hover:bg-neutral-800 dark:data-[in-range=true]:bg-neutral-800 dark:data-[range-end=true]:bg-white dark:data-[range-end=true]:text-neutral-900 dark:data-[range-start=true]:bg-white dark:data-[range-start=true]:text-neutral-900"
						/>
					{/snippet}
				</DateRangePicker.GridBody>
			</DateRangePicker.Grid>
		{/snippet}
	</DateRangePicker.Calendar>
{/snippet}

<LocaleProvider locale="en-US">
	<DateRangePicker.Root
		bind:open
		openOnTouch
		closeOnSelect={!phone.current}
		bind:value
		class="group w-80 max-w-full space-y-2"
	>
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
						class="flex min-w-0 items-center gap-0.5 text-sm tabular-nums text-neutral-900 dark:text-white"
					>
						{#snippet children(segment)}
							<DateRangePicker.Segment
								part="start"
								{segment}
								class="inline px-0.5 caret-transparent outline-hidden transition-colors data-disabled:cursor-not-allowed data-focused:bg-neutral-900 data-focused:text-white data-placeholder:text-neutral-500 dark:data-placeholder:text-neutral-400 data-[type=literal]:px-0 data-[type=literal]:text-neutral-400 dark:data-focused:bg-white dark:data-focused:text-neutral-900"
							/>
						{/snippet}
					</DateRangePicker.Input>
					<span class="text-sm text-neutral-400" aria-hidden="true">–</span>
				</div>
				<DateRangePicker.Input
					part="end"
					aria-label="End date"
					class="flex min-w-0 items-center gap-0.5 text-sm tabular-nums text-neutral-900 dark:text-white"
				>
					{#snippet children(segment)}
						<DateRangePicker.Segment
							part="end"
							{segment}
							class="inline px-0.5 caret-transparent outline-hidden transition-colors data-disabled:cursor-not-allowed data-focused:bg-neutral-900 data-focused:text-white data-placeholder:text-neutral-500 dark:data-placeholder:text-neutral-400 data-[type=literal]:px-0 data-[type=literal]:text-neutral-400 dark:data-focused:bg-white dark:data-focused:text-neutral-900"
						/>
					{/snippet}
				</DateRangePicker.Input>
			</div>
			<DateRangePicker.Trigger
				bind:element={trigger}
				class="touch-target inline-flex size-5 shrink-0 items-center justify-center text-neutral-500 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 pointer-coarse:-me-1.5 pointer-coarse:size-10 dark:text-neutral-300 dark:hover:bg-neutral-800"
			>
				<CalendarIcon class="size-3.5 pointer-coarse:size-4" />
			</DateRangePicker.Trigger>
		</div>
		{#if phone.current}
			<PickerSheet bind:open {trigger} title="Dates" doneDisabled={needsEnd}>
				<DateRangePicker.Popover positioning={false} role="group"
					>{@render panel()}</DateRangePicker.Popover
				>
			</PickerSheet>
		{:else}
			<DateRangePicker.Popover
				class="mt-1 border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
			>
				{@render panel()}
			</DateRangePicker.Popover>
		{/if}
	</DateRangePicker.Root>
</LocaleProvider>
