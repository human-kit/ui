<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { LocaleProvider } from '@human-kit/ui';
	import { DatePicker } from '@human-kit/ui/datepicker';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import PickerSheet from '../../picker-sheet.svelte';

	let value = $state<string | null>(null);
	// The bounds follow today, so that the demo has days to select on every date.
	function daysFromToday(days: number) {
		const now = new Date();
		return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).toLocaleDateString(
			'sv-SE'
		);
	}
	const minValue = daysFromToday(-3);
	const maxValue = daysFromToday(10);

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
			? 'w-full'
			: 'w-[17rem] max-w-[calc(100vw-1rem)] pointer-coarse:w-[20.5rem]'}
	>
		<div class="flex items-center justify-between gap-2 p-2">
			<DatePicker.TriggerPrevious
				class="inline-flex size-8 pointer-coarse:size-11 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
			>
				<ChevronLeft class="size-4" />
			</DatePicker.TriggerPrevious>
			<DatePicker.Heading
				class="text-center text-sm font-medium text-neutral-900 dark:text-white"
			/>
			<DatePicker.TriggerNext
				class="inline-flex size-8 pointer-coarse:size-11 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
			>
				<ChevronRight class="size-4" />
			</DatePicker.TriggerNext>
		</div>
		<DatePicker.Grid
			class="border-separate border-spacing-1 px-2 pb-2 pointer-coarse:border-spacing-x-0 [&_table]:w-full [&_table]:table-fixed"
		>
			<DatePicker.GridHeader>
				{#snippet children(dayLabel: string)}
					<DatePicker.HeaderCell
						class="h-8 text-center text-xs font-medium text-neutral-500 dark:text-neutral-400"
					>
						{dayLabel}
					</DatePicker.HeaderCell>
				{/snippet}
			</DatePicker.GridHeader>
			<DatePicker.GridBody>
				{#snippet children(date: string)}
					<DatePicker.BodyCell
						{date}
						class="flex h-8 w-full pointer-coarse:h-11 items-center justify-center text-sm data-today:font-semibold data-today:underline data-today:underline-offset-4 text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-40 data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white data-[unavailable=true]:opacity-40 dark:text-white dark:hover:bg-neutral-800 dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900"
					/>
				{/snippet}
			</DatePicker.GridBody>
		</DatePicker.Grid>
	</DatePicker.Calendar>
{/snippet}

<div class="w-full max-w-xs">
	<LocaleProvider locale="en-US">
		<DatePicker.Root bind:open openOnTouch bind:value {minValue} {maxValue} class="group space-y-2">
			<div
				class="flex min-h-8 items-center gap-1 border border-neutral-300 bg-white px-1.5 transition-colors pointer-coarse:min-h-10 group-data-[focus-within=true]:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:group-data-[focus-within=true]:border-white"
			>
				<DatePicker.Input
					aria-label="Date input"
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
					class="touch-target inline-flex size-5 shrink-0 items-center justify-center text-neutral-500 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 pointer-coarse:-me-1.5 pointer-coarse:size-10 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<CalendarIcon class="size-3.5 pointer-coarse:size-4" />
				</DatePicker.Trigger>
			</div>
			{#if phone.current}
				<PickerSheet bind:open {trigger} title="Date">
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

	<p class="mt-4 text-sm text-neutral-500 dark:text-neutral-400">
		Selectable range: {minValue} → {maxValue}
	</p>
</div>
