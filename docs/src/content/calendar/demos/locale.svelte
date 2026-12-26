<script lang="ts">
	import { Calendar, LocaleProvider, Select } from '@human-kit/ui';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let locale = $state('es-ES');
	let value = $state('');

	const locales = [
		{ id: 'en-US', label: 'English' },
		{ id: 'es-ES', label: 'Español' },
		{ id: 'pt-BR', label: 'Português' },
		{ id: 'fr-FR', label: 'Français' },
		{ id: 'de-DE', label: 'Deutsch' }
	];
</script>

<div class="flex w-full flex-col items-center gap-3">
	<Select.Root
		aria-label="Language"
		bind:value={() => locale, (next) => (locale = String(next ?? locale))}
		items={locales}
	>
		<Select.Trigger
			class="flex h-8 w-44 items-center justify-between gap-2 border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none transition-colors data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:data-focus-visible:outline-white"
		>
			<Select.Value class="truncate" />
			<ChevronDown class="size-4 shrink-0 text-neutral-500" />
		</Select.Trigger>
		<Select.Popover
			class="mt-1 w-(--trigger-width) border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
		>
			<Select.List class="max-h-60 overflow-auto outline-none">
				{#each locales as option (option.id)}
					<Select.Item
						id={option.id}
						class="flex cursor-default items-center justify-between gap-2 px-2 py-1 text-sm text-neutral-900 outline-none data-focused:bg-neutral-100 pointer-coarse:min-h-10 dark:text-white dark:data-focused:bg-neutral-800 forced-colors:data-focused:forced-color-adjust-none forced-colors:data-focused:bg-[Highlight] forced-colors:data-focused:text-[HighlightText]"
					>
						{option.label}
						<Select.ItemIndicator />
					</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>

	<LocaleProvider {locale}>
		<Calendar.Root
			bind:value
			class="w-full max-w-[17.125rem] pointer-coarse:max-w-[20.625rem] border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			<div class="flex items-center justify-between gap-2 p-2">
				<Calendar.TriggerPrevious
					class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<ChevronLeft class="size-4" />
				</Calendar.TriggerPrevious>
				<Calendar.Heading
					class="text-center text-sm font-medium text-neutral-900 dark:text-white"
				/>
				<Calendar.TriggerNext
					class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<ChevronRight class="size-4" />
				</Calendar.TriggerNext>
			</div>
			<Calendar.Grid
				weekdayStyle="narrow"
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
							class="flex h-8 w-full pointer-coarse:h-10 items-center justify-center text-sm data-today:font-semibold data-today:underline data-today:underline-offset-4 text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 data-outside-month:opacity-40 data-selected:bg-neutral-900 data-selected:text-white dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-selected:bg-white dark:data-selected:text-neutral-900"
						/>
					{/snippet}
				</Calendar.GridBody>
			</Calendar.Grid>
		</Calendar.Root>
	</LocaleProvider>
</div>
