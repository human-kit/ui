<script lang="ts">
	import { ComboBox, Toggle, ToggleGroup } from '@human-kit/ui';
	import { listRow, popupList } from '../../demo-classes.js';

	const countries = [
		{ id: 'ar', name: 'Argentina' },
		{ id: 'br', name: 'Brazil' },
		{ id: 'ca', name: 'Canada' },
		{ id: 'fr', name: 'France' },
		{ id: 'de', name: 'Germany' },
		{ id: 'jp', name: 'Japan' },
		{ id: 'us', name: 'United States' }
	];

	const modes = [
		{ id: 'focus', label: 'On focus' },
		{ id: 'input', label: 'On typing' },
		{ id: 'press', label: 'On press' }
	] as const;

	let mode = $state<'focus' | 'input' | 'press'>('focus');
	let value = $state<string | number | null>(null);
</script>

<div class="flex w-full max-w-xs flex-col gap-3">
	<!-- Segmented switch for the `trigger` prop, which controls when the popover opens. -->
	<ToggleGroup.Root
		selectionMode="single"
		disallowEmptySelection
		value={[mode]}
		onChange={(next) => (mode = next[0] as typeof mode)}
		aria-label="Open mode"
		class="inline-flex items-center gap-1 self-start border border-neutral-300 p-1 dark:border-neutral-700"
	>
		{#each modes as m (m.id)}
			<Toggle.Root
				value={m.id}
				class="inline-flex items-center justify-center border border-transparent px-2 py-1 pointer-coarse:min-h-10 pointer-coarse:px-3 text-xs text-neutral-600 outline-none transition-[color,background-color,opacity] duration-100 data-[hovered=true]:bg-neutral-100 data-[pressed=true]:opacity-60 data-[pressed=true]:duration-0 data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white data-[disabled=true]:opacity-50 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-neutral-300 dark:data-[hovered=true]:bg-neutral-800 dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900 dark:data-[focus-visible=true]:outline-white"
			>
				{m.label}
			</Toggle.Root>
		{/each}
	</ToggleGroup.Root>

	<!-- Remount when the mode changes so the open behavior resets cleanly. -->
	{#key mode}
		<ComboBox.Root trigger={mode} items={countries} autoHighlight bind:value>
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
	{/key}
</div>
