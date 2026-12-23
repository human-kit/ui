<script lang="ts">
	import { Calendar, LocaleProvider } from '@human-kit/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let locale = $state('es-ES');
	let value = $state('');

	const locales = ['en-US', 'es-ES', 'pt-BR', 'fr-FR', 'de-DE'];
</script>

<div class="flex flex-col items-center gap-3">
	<select
		bind:value={locale}
		aria-label="Locale"
		class="h-8 border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none transition-colors focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-white"
	>
		{#each locales as option (option)}
			<option value={option}>{option}</option>
		{/each}
	</select>

	<LocaleProvider {locale}>
		<Calendar.Root
			bind:value
			class="w-fit border border-neutral-200 bg-white shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			<div class="flex items-center justify-between gap-2 p-2">
				<Calendar.TriggerPrevious
					class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<ChevronLeft class="size-4" />
				</Calendar.TriggerPrevious>
				<Calendar.Heading class="text-sm font-medium text-neutral-900 dark:text-white" />
				<Calendar.TriggerNext
					class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-600 outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
				>
					<ChevronRight class="size-4" />
				</Calendar.TriggerNext>
			</div>
			<Calendar.Grid weekdayStyle="narrow" class="border-separate border-spacing-1 px-2 pb-2">
				<Calendar.GridHeader>
					{#snippet children(day)}
						<Calendar.HeaderCell
							class="size-8 pointer-coarse:size-10 text-center text-xs font-medium text-neutral-500 dark:text-neutral-400"
						>
							{day}
						</Calendar.HeaderCell>
					{/snippet}
				</Calendar.GridHeader>
				<Calendar.GridBody>
					{#snippet children(date)}
						<Calendar.BodyCell
							{date}
							class="inline-flex size-8 pointer-coarse:size-10 items-center justify-center align-middle text-sm data-today:font-semibold data-today:underline data-today:underline-offset-4 text-neutral-900 outline-none data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white transition-colors hover:bg-neutral-100 data-outside-month:opacity-40 data-selected:bg-neutral-900 data-selected:text-white dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-selected:bg-white dark:data-selected:text-neutral-900"
						/>
					{/snippet}
				</Calendar.GridBody>
			</Calendar.Grid>
		</Calendar.Root>
	</LocaleProvider>
</div>
