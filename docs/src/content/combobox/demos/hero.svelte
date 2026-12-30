<script lang="ts">
	import { ComboBox } from '@human-kit/ui';
	import { listRow, popupList } from '../../demo-classes.js';

	const countries = [
		{ id: 'ar', name: 'Argentina' },
		{ id: 'br', name: 'Brazil' },
		{ id: 'ca', name: 'Canada' },
		{ id: 'fr', name: 'France' },
		{ id: 'de', name: 'Germany' },
		{ id: 'it', name: 'Italy' },
		{ id: 'jp', name: 'Japan' },
		{ id: 'mx', name: 'Mexico' },
		{ id: 'es', name: 'Spain' },
		{ id: 'us', name: 'United States' }
	];

	let value = $state<string | number | null>(null);
</script>

<div class="w-full max-w-xs">
	<ComboBox.Root trigger="focus" autoHighlight bind:value>
		<!-- One bordered field: the input is borderless and the Clear / Trigger are
		     borderless icon buttons living inside it, so it reads as a single control. -->
		<div
			class="flex h-8 items-center gap-0.5 border border-neutral-300 bg-white pr-1 pl-2 pointer-coarse:gap-0 pointer-coarse:pr-0 transition-colors focus-within:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:focus-within:border-white pointer-coarse:h-10"
		>
			<ComboBox.Input
				placeholder="Search countries..."
				class="min-w-0 flex-1 border-0 bg-transparent text-sm pointer-coarse:self-stretch pointer-coarse:text-[16px] text-neutral-900 outline-none placeholder:text-neutral-500 dark:text-white dark:placeholder:text-neutral-400"
			/>
			<ComboBox.Clear
				class="inline-flex size-6 shrink-0 items-center justify-center text-neutral-500 outline-none transition-colors duration-100 hover:bg-neutral-100 hover:text-neutral-900 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:hover:text-neutral-200 data-[disabled=true]:invisible pointer-coarse:-my-px pointer-coarse:size-10"
			/>
			<ComboBox.Trigger
				class="inline-flex size-6 shrink-0 items-center justify-center text-neutral-500 outline-none transition-colors duration-100 hover:bg-neutral-100 hover:text-neutral-900 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:hover:text-neutral-200 pointer-coarse:-my-px pointer-coarse:size-10"
			/>
		</div>

		<ComboBox.Popover
			class="mt-1 max-h-60 w-(--trigger-width) overflow-auto border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			<ComboBox.List class={popupList.touch}>
				{#each countries as country (country.id)}
					<ComboBox.Item
						id={country.id}
						textValue={country.name}
						class="flex cursor-default items-center justify-between gap-2 px-2 py-1 {listRow.touch} text-sm text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 {listRow.press} dark:text-white dark:data-[focused=true]:bg-neutral-800 {listRow.forced}"
					>
						{country.name}
						<ComboBox.ItemIndicator />
					</ComboBox.Item>
				{/each}
				<ComboBox.Empty
					class="px-2 py-1 text-sm text-neutral-500 pointer-coarse:py-2.5 dark:text-neutral-400"
				>
					No countries found
				</ComboBox.Empty>
			</ComboBox.List>
		</ComboBox.Popover>
	</ComboBox.Root>
</div>
