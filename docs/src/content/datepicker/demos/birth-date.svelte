<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { LocaleProvider } from '@human-kit/ui';
	import { DatePicker } from '@human-kit/ui/datepicker';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import PickerSheet from '../../picker-sheet.svelte';

	let value = $state<string | null>(null);

	// A birth date is never after today, so the list of years ends there.
	const maxValue = new Date().toLocaleDateString('sv-SE');

	const nav =
		'inline-flex size-10 pointer-coarse:size-11 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 data-disabled:opacity-40 dark:text-neutral-300';
	const heading =
		'group inline-flex h-10 pointer-coarse:h-11 items-center gap-1 px-1 sm:px-2 text-sm font-medium text-neutral-900 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:text-white';
	// Three marks that do not hide each other: the filled cell is the selected one, the outline is the
	// month or the year that the heading shows, and the underline is today.
	const cell =
		'flex w-full items-center justify-center border border-transparent text-sm text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 data-current:border-neutral-400 data-current:font-semibold data-today:underline data-today:underline-offset-4 data-disabled:pointer-events-none data-disabled:opacity-40 data-selected:bg-neutral-900 data-selected:text-white dark:data-selected:bg-white dark:data-selected:text-neutral-900 dark:text-white dark:data-current:border-neutral-500';

	// A phone shows the panel as a sheet. The panel is closed when the page loads, so the page does
	// not move when the browser knows the answer.
	const phone = new MediaQuery(
		'(pointer: coarse) and (max-width: 40rem), (pointer: coarse) and (max-height: 30rem)'
	);
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
</script>

{#snippet panel()}
	<DatePicker.Calendar
		class={phone.current
			? 'group/calendar w-full'
			: 'group/calendar w-[20.5rem] max-w-[calc(100vw-1rem)]'}
	>
		<div class="flex items-center justify-between py-2 sm:gap-1 sm:px-2">
			<DatePicker.TriggerPrevious class={nav}>
				<ChevronLeft class="size-4 rtl:-scale-x-100" />
			</DatePicker.TriggerPrevious>
			<div class="flex min-w-0 flex-wrap items-center justify-center">
				<DatePicker.ViewTrigger target="month" class={heading}>
					{#snippet children({ label })}
						{label}
						<ChevronDown
							class="size-3.5 text-neutral-500 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-open:rotate-180 group-has-data-focus-visible/calendar:transition-none motion-reduce:transition-none"
						/>
					{/snippet}
				</DatePicker.ViewTrigger>
				<DatePicker.ViewTrigger target="year" class={heading}>
					{#snippet children({ label })}
						{label}
						<ChevronDown
							class="size-3.5 text-neutral-500 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-open:rotate-180 group-has-data-focus-visible/calendar:transition-none motion-reduce:transition-none"
						/>
					{/snippet}
				</DatePicker.ViewTrigger>
			</div>
			<DatePicker.TriggerNext class={nav}>
				<ChevronRight class="size-4 rtl:-scale-x-100" />
			</DatePicker.TriggerNext>
		</div>
		<!-- One fixed height for the three views, so the popover never moves. -->
		<div class="h-[19.25rem] pointer-coarse:h-[20.75rem] px-2 pb-2">
			<DatePicker.Grid
				class="calendar-view h-full [&_table]:w-full [&_table]:table-fixed [&_table]:border-separate [&_table]:border-spacing-1"
			>
				<DatePicker.GridHeader>
					{#snippet children(dayLabel: string)}
						<DatePicker.HeaderCell
							class="h-8 text-xs font-medium text-neutral-500 dark:text-neutral-400"
						>
							{dayLabel}
						</DatePicker.HeaderCell>
					{/snippet}
				</DatePicker.GridHeader>
				<DatePicker.GridBody>
					{#snippet children(date: string)}
						<DatePicker.BodyCell
							{date}
							class="flex h-10 pointer-coarse:h-11 w-full items-center justify-center text-sm text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 data-today:font-semibold data-today:underline data-today:underline-offset-4 data-selected:bg-neutral-900 data-selected:text-white dark:data-selected:bg-white dark:data-selected:text-neutral-900 dark:text-white data-disabled:cursor-not-allowed data-disabled:opacity-40 data-unavailable:opacity-40"
						/>
					{/snippet}
				</DatePicker.GridBody>
			</DatePicker.Grid>
			<DatePicker.YearGrid
				class="calendar-view scroll-fade-y h-full [&_table]:w-full [&_table]:border-separate [&_table]:border-spacing-1"
				cellClass="{cell} h-10 pointer-coarse:h-11"
			/>
			<DatePicker.MonthGrid
				class="calendar-view h-full [&_table]:w-full [&_table]:border-separate [&_table]:border-spacing-1"
				cellClass="{cell} h-[4.375rem] pointer-coarse:h-[4.875rem]"
			/>
		</div>
	</DatePicker.Calendar>
{/snippet}

<div class="w-full max-w-xs">
	<LocaleProvider locale="en-US">
		<DatePicker.Root bind:open openOnTouch bind:value {maxValue} class="group space-y-2">
			<div
				class="flex min-h-10 items-center gap-1 border border-neutral-300 bg-white px-1.5 transition-colors group-data-[focus-within=true]:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:group-data-[focus-within=true]:border-white"
			>
				<DatePicker.Input
					aria-label="Birth date"
					class="flex min-w-0 flex-1 items-center gap-0.5 text-sm text-neutral-900 dark:text-white"
				>
					{#snippet children(segment)}
						<DatePicker.Segment
							{segment}
							class="inline px-0.5 caret-transparent outline-hidden transition-colors data-disabled:cursor-not-allowed data-focused:bg-neutral-900 data-focused:text-white data-placeholder:text-neutral-500 dark:data-placeholder:text-neutral-400 data-[type=literal]:px-0 data-[type=literal]:text-neutral-400 dark:data-focused:bg-white dark:data-focused:text-neutral-900"
						/>
					{/snippet}
				</DatePicker.Input>
				<DatePicker.Trigger
					bind:element={trigger}
					class="inline-flex size-8 shrink-0 items-center justify-center pointer-coarse:-me-1.5 pointer-coarse:size-10 text-neutral-500 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<CalendarIcon class="size-4" />
				</DatePicker.Trigger>
			</div>
			{#if phone.current}
				<PickerSheet bind:open {trigger} title="Birth date">
					<DatePicker.Popover positioning={false} role="group">{@render panel()}</DatePicker.Popover
					>
				</PickerSheet>
			{:else}
				<DatePicker.Popover
					class="mt-1 border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
				>
					{@render panel()}
				</DatePicker.Popover>
			{/if}
		</DatePicker.Root>
	</LocaleProvider>

	<p class="mt-4 text-sm text-neutral-500 dark:text-neutral-400">Value: {value ?? 'null'}</p>
</div>
