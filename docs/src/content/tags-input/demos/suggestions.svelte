<script lang="ts">
	import { ComboBox, TagsInput } from '@human-kit/ui';
	import X from '@lucide/svelte/icons/x';

	const known = ['Bug', 'Design', 'Documentation', 'Feature', 'Performance', 'Question'];

	let tags = $state(['Bug']);
	const suggestions = $derived(known.filter((tag) => !tags.includes(tag)));
</script>

<TagsInput.Root bind:value={tags} class="w-full max-w-sm">
	{#snippet children({ add })}
		<TagsInput.Label class="mb-1.5 block text-sm font-medium text-neutral-900 dark:text-white">
			Topics
		</TagsInput.Label>
		<ComboBox.Root onChange={add} aria-label="Topics">
			<TagsInput.Control
				class="flex min-h-8 cursor-text flex-wrap items-center gap-1 pointer-coarse:min-h-10 pointer-coarse:gap-2 border border-neutral-300 bg-white px-1 py-[3px] transition-colors data-[focus-within=true]:border-neutral-900 data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:data-[focus-within=true]:border-white dark:data-[invalid=true]:border-red-400"
			>
				<TagsInput.Tags class="contents">
					{#snippet children({ item })}
						<TagsInput.Tag
							class="inline-flex max-w-full cursor-default items-center gap-1 pointer-coarse:min-h-8 bg-neutral-100 py-0.5 ps-2 pe-1 text-xs text-neutral-700 data-[focused=true]:bg-neutral-900 data-[focused=true]:text-white dark:bg-neutral-800 dark:text-neutral-200 dark:data-[focused=true]:bg-white dark:data-[focused=true]:text-neutral-900"
						>
							<span class="truncate">{item.label}</span>
							<TagsInput.TagRemove
								class="relative shrink-0 opacity-60 hover:opacity-100 pointer-coarse:grid pointer-coarse:size-8 pointer-coarse:place-items-center pointer-coarse:after:absolute pointer-coarse:after:-inset-1"
							>
								<X class="size-3.5" />
							</TagsInput.TagRemove>
						</TagsInput.Tag>
					{/snippet}
				</TagsInput.Tags>
				<TagsInput.Input
					placeholder="Choose or type a topic…"
					class="min-w-40 flex-1 border-0 bg-transparent px-1 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 dark:text-white dark:placeholder:text-neutral-500"
				>
					{#snippet children({ props })}
						<ComboBox.Input {...props} />
					{/snippet}
				</TagsInput.Input>
			</TagsInput.Control>
			<ComboBox.Popover
				class="mt-1 max-h-60 w-(--trigger-width) overflow-auto border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
			>
				<ComboBox.List emptyPlaceholder="Press Enter to add this topic">
					{#each suggestions as tag (tag)}
						<ComboBox.Item
							id={tag}
							textValue={tag}
							class="cursor-default px-2 py-1 text-sm text-neutral-900 outline-none hover:bg-neutral-100 data-[focused=true]:bg-neutral-100 dark:text-white dark:hover:bg-neutral-800 dark:data-[focused=true]:bg-neutral-800"
						>
							{tag}
						</ComboBox.Item>
					{/each}
				</ComboBox.List>
			</ComboBox.Popover>
		</ComboBox.Root>
	{/snippet}
</TagsInput.Root>
