<script lang="ts">
	import { ComboBox, TagsInput } from '@human-kit/ui';
	import X from '@lucide/svelte/icons/x';

	const known = ['Bug', 'Design', 'Documentation', 'Feature', 'Performance', 'Question'];

	let tags = $state(['Bug']);
	let text = $state('');
	const suggestions = $derived(known.filter((tag) => !tags.includes(tag)));
	// A text that is not in the list is an option too, thus a finger can add it.
	const created = $derived([...known, ...tags].includes(text.trim()) ? '' : text.trim());

	const option =
		'cursor-default px-2 py-1 text-sm text-neutral-900 outline-none hover:bg-neutral-100 data-[focused=true]:bg-neutral-100 pointer-coarse:py-2.5 dark:text-white dark:hover:bg-neutral-800 dark:data-[focused=true]:bg-neutral-800';
</script>

{#snippet empty()}
	<p class="px-2 py-1 text-sm text-neutral-500 pointer-coarse:py-2.5 dark:text-neutral-400">
		{tags.includes(text.trim()) ? `${text.trim()} is already in the list` : 'No other topics'}
	</p>
{/snippet}

<TagsInput.Root bind:value={tags} class="w-full max-w-sm">
	{#snippet children({ add, rejection })}
		<TagsInput.Label class="mb-1.5 block text-sm font-medium text-neutral-900 dark:text-white">
			Topics
		</TagsInput.Label>
		<ComboBox.Root bind:inputValue={text} onChange={add} aria-label="Topics">
			<TagsInput.Control
				class="flex min-h-8 cursor-text flex-wrap items-center gap-1 pointer-coarse:min-h-11 pointer-coarse:gap-x-1.5 pointer-coarse:gap-y-2 pointer-coarse:px-1.5 pointer-coarse:py-1.5 border border-neutral-300 bg-white px-1 py-[3px] transition-colors duration-100 data-[focus-within=true]:border-neutral-900 data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:data-[focus-within=true]:border-white dark:data-[invalid=true]:border-red-400"
			>
				<TagsInput.Tags class="contents">
					{#snippet children({ item })}
						<TagsInput.Tag
							class="inline-flex max-w-full cursor-default items-center gap-1 bg-neutral-100 py-0.5 ps-2 pe-1 pointer-coarse:h-7.5 pointer-coarse:gap-0.5 pointer-coarse:py-0 pointer-coarse:ps-2.5 pointer-coarse:pe-0.5 text-xs text-neutral-700 data-[focused=true]:bg-neutral-900 data-[focused=true]:text-white data-[duplicate=true]:outline-1 data-[duplicate=true]:outline-red-600 dark:bg-neutral-800 dark:text-neutral-200 dark:data-[focused=true]:bg-white dark:data-[focused=true]:text-neutral-900 dark:data-[duplicate=true]:outline-red-400"
						>
							<span class="min-w-6 truncate text-center pointer-coarse:min-w-7">{item.label}</span>
							<TagsInput.TagRemove
								class="relative shrink-0 opacity-60 transition-opacity duration-100 after:absolute after:-inset-[5px] hover:opacity-100 data-pressed:opacity-40 data-pressed:duration-0 pointer-coarse:grid pointer-coarse:w-6 pointer-coarse:place-items-center pointer-coarse:self-stretch pointer-coarse:after:-inset-y-1 pointer-coarse:after:start-0 pointer-coarse:after:-end-2"
							>
								<X class="size-3.5" />
							</TagsInput.TagRemove>
						</TagsInput.Tag>
					{/snippet}
				</TagsInput.Tags>
				<TagsInput.Input
					placeholder="Choose or type a topic…"
					class="min-w-40 flex-1 pointer-coarse:min-w-45 border-0 bg-transparent px-1 text-base sm:text-sm pointer-coarse:h-7.5 pointer-coarse:px-0.5 pointer-coarse:text-base text-neutral-900 outline-none placeholder:text-neutral-500 dark:text-white dark:placeholder:text-neutral-400"
				>
					{#snippet children({ props })}
						<ComboBox.Input {...props} />
					{/snippet}
				</TagsInput.Input>
			</TagsInput.Control>
			<ComboBox.Popover
				class="mt-1 max-h-60 w-(--trigger-width) overflow-auto border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
			>
				<ComboBox.List emptyPlaceholder={empty}>
					{#each suggestions as tag (tag)}
						<ComboBox.Item id={tag} textValue={tag} class={option}>{tag}</ComboBox.Item>
					{/each}
					{#if created}
						{#key created}
							<ComboBox.Item id={created} textValue={created} class={option}>
								Add “{created}”
							</ComboBox.Item>
						{/key}
					{/if}
				</ComboBox.List>
			</ComboBox.Popover>
		</ComboBox.Root>
		<p class="mt-1.5 min-h-4 text-xs text-red-600 dark:text-red-400">{rejection?.message}</p>
	{/snippet}
</TagsInput.Root>
