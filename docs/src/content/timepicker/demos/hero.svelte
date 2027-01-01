<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { LocaleProvider } from '@human-kit/ui';
	import { TimePicker } from '@human-kit/ui/timepicker';
	import ClockIcon from '@lucide/svelte/icons/clock';
	import PickerSheet from '../../picker-sheet.svelte';

	let value = $state<string | null>(null);

	// A phone shows the panel as a sheet. The panel is closed when the page loads, so the page does
	// not move when the browser knows the answer.
	const phone = new MediaQuery(
		'(pointer: coarse) and (max-width: 40rem), (pointer: coarse) and (max-height: 30rem)'
	);
	// The wheels of the sheet show this time while there is no value. Only Done, or a change of a
	// wheel, makes a value of it.
	const start = '12:00';
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
</script>

{#snippet panel()}
	<TimePicker.Clock class="flex justify-center gap-2">
		{#snippet column(col)}
			<TimePicker.WheelColumn
				type={col.type}
				class="z-20 h-44 w-16 [scrollbar-width:none] pointer-coarse:h-55 pointer-coarse:w-20"
			>
				{#snippet children(option, selected)}
					<TimePicker.WheelItem
						type={col.type}
						{option}
						{selected}
						class="relative z-30 flex min-h-8 items-center justify-center px-2 text-sm pointer-coarse:min-h-11 pointer-coarse:text-xl whitespace-nowrap opacity-50 transition-opacity data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-30 data-[selected=true]:font-medium data-[selected=true]:text-neutral-900 data-[selected=true]:opacity-100 dark:data-[selected=true]:text-white"
					/>
				{/snippet}
			</TimePicker.WheelColumn>
		{/snippet}
		<TimePicker.Axis
			class="z-10 h-8 pointer-coarse:h-11 bg-neutral-100 ring-1 ring-neutral-300 ring-inset dark:bg-neutral-800 dark:ring-neutral-600"
		/>
	</TimePicker.Clock>
{/snippet}

<div class="w-full max-w-xs">
	<LocaleProvider locale="es-AR">
		<TimePicker.Root
			bind:open
			openOnTouch
			placeholderValue={phone.current ? start : undefined}
			bind:value
			class="group space-y-2"
		>
			<div
				class="flex min-h-8 items-center gap-1 border border-neutral-300 bg-white px-1.5 transition-colors pointer-coarse:min-h-10 group-data-[focus-within=true]:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:group-data-[focus-within=true]:border-white"
			>
				<TimePicker.Input
					aria-label="Time input"
					class="flex min-w-0 flex-1 items-center gap-0.5 text-sm text-neutral-900 dark:text-white"
				>
					{#snippet children(segment)}
						<TimePicker.Segment
							{segment}
							class="inline pointer-coarse:[&[contenteditable=true]]:text-[16px] px-0.5 caret-transparent outline-hidden transition-colors data-disabled:cursor-not-allowed data-focused:bg-neutral-900 data-focused:text-white data-placeholder:text-neutral-500 dark:data-placeholder:text-neutral-400 data-[type=literal]:px-0 data-[type=literal]:text-neutral-400 dark:data-focused:bg-white dark:data-focused:text-neutral-900"
						/>
					{/snippet}
				</TimePicker.Input>
				<TimePicker.Trigger
					bind:element={trigger}
					class="touch-target inline-flex size-5 shrink-0 items-center justify-center text-neutral-500 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 pointer-coarse:-me-1.5 pointer-coarse:size-10 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<ClockIcon class="size-3.5 pointer-coarse:size-4" />
				</TimePicker.Trigger>
			</div>
			{#if phone.current}
				<PickerSheet bind:open {trigger} title="Time" onDone={() => (value ??= start)}>
					<TimePicker.Popover positioning={false} role="group">
						{@render panel()}
					</TimePicker.Popover>
				</PickerSheet>
			{:else}
				<TimePicker.Popover
					class="border border-neutral-200 bg-white p-2 shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
				>
					{@render panel()}
				</TimePicker.Popover>
			{/if}
		</TimePicker.Root>
	</LocaleProvider>

	<p class="mt-4 text-sm text-neutral-500 dark:text-neutral-400">Value: {value ?? 'null'}</p>
</div>
