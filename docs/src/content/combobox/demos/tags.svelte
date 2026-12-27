<script lang="ts">
	import { ComboBox } from '@human-kit/ui';
	import X from '@lucide/svelte/icons/x';

	const fruits = [
		{ id: 'apple', name: 'Apple' },
		{ id: 'banana', name: 'Banana' },
		{ id: 'cherry', name: 'Cherry' },
		{ id: 'grape', name: 'Grape' },
		{ id: 'mango', name: 'Mango' },
		{ id: 'orange', name: 'Orange' }
	];

	let value = $state<(string | number)[]>([]);
</script>

<div class="w-full max-w-lg">
	<ComboBox.Root selectionMode="multiple" autoHighlight bind:value>
		<div
			class="flex min-h-8 items-center gap-0.5 border border-neutral-300 bg-white px-1 transition-colors focus-within:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:focus-within:border-white pointer-coarse:min-h-10"
		>
			<!-- The chips are in the field, before the input. The popover is under the field, thus the
			     first chip does not move the list while the pointer is on it. -->
			<div class="flex min-w-0 flex-1 flex-wrap items-center gap-1 py-0.5 pointer-coarse:gap-2">
				<ComboBox.Tags class="contents">
					{#snippet children({ item })}
						<ComboBox.Tag
							class="inline-flex items-center gap-1 bg-neutral-100 py-0.5 pr-1 pl-2 text-xs text-neutral-700 data-[focused=true]:bg-neutral-300 pointer-coarse:min-h-9 dark:bg-neutral-800 dark:text-neutral-200 dark:data-[focused=true]:bg-neutral-600"
						>
							<span class="min-w-6 truncate text-center pointer-coarse:min-w-12">{item.label}</span>
							<ComboBox.TagRemove
								class="relative shrink-0 after:absolute after:-inset-[5px] hover:bg-neutral-200 data-pressed:bg-neutral-300 pointer-coarse:grid pointer-coarse:size-8 pointer-coarse:place-items-center pointer-coarse:after:-inset-1 dark:hover:bg-neutral-700 dark:data-pressed:bg-neutral-600"
							>
								<X class="size-3.5" />
							</ComboBox.TagRemove>
						</ComboBox.Tag>
					{/snippet}
				</ComboBox.Tags>
				<ComboBox.Input
					placeholder={value.length > 0 ? undefined : 'Select fruits...'}
					aria-label="Fruits"
					class="min-w-12 flex-1 border-0 bg-transparent px-1 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 dark:text-white dark:placeholder:text-neutral-400"
				/>
			</div>
			<ComboBox.Trigger
				class="inline-flex size-6 shrink-0 items-center justify-center text-neutral-500 outline-none transition-colors duration-100 hover:bg-neutral-100 hover:text-neutral-900 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:hover:text-neutral-200 pointer-coarse:size-8"
			/>
		</div>

		<ComboBox.Popover
			class="mt-1 max-h-60 w-(--trigger-width) overflow-auto border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			<ComboBox.List>
				{#each fruits as fruit (fruit.id)}
					<ComboBox.Item
						id={fruit.id}
						textValue={fruit.name}
						class="flex cursor-default items-center justify-between gap-2 px-2 py-1 text-sm text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 data-[pressed=true]:bg-neutral-200 dark:text-white dark:data-[focused=true]:bg-neutral-800 dark:data-[pressed=true]:bg-neutral-700 forced-colors:data-[focused=true]:forced-color-adjust-none forced-colors:data-[focused=true]:bg-[Highlight] forced-colors:data-[focused=true]:text-[HighlightText]"
					>
						{fruit.name}
						<ComboBox.ItemIndicator />
					</ComboBox.Item>
				{/each}
				<ComboBox.Empty class="px-2 py-1 text-sm text-neutral-500 dark:text-neutral-400">
					No fruits found
				</ComboBox.Empty>
			</ComboBox.List>
		</ComboBox.Popover>
	</ComboBox.Root>
</div>
