<script lang="ts">
	import { ComboBox, TagsInput } from '@human-kit/ui';
	import X from '@lucide/svelte/icons/x';
	import { listRow, popupList, tagField } from '../../demo-classes.js';

	const known = ['Bug', 'Design', 'Documentation', 'Feature', 'Performance', 'Question'];

	let tags = $state(['Bug']);
	let text = $state('');
	const suggestions = $derived(known.filter((tag) => !tags.includes(tag)));
	// A text that is not in the list is an option too, thus a finger can add it.
	const created = $derived([...known, ...tags].includes(text.trim()) ? '' : text.trim());

	const option = `cursor-default px-2 py-1 ${listRow.touch} text-sm text-neutral-900 outline-none hover:bg-neutral-100 data-[focused=true]:bg-neutral-100 ${listRow.press} dark:text-white dark:hover:bg-neutral-800 dark:data-[focused=true]:bg-neutral-800 ${listRow.forced}`;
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
				class="flex min-h-8 cursor-text flex-wrap items-center gap-1 {tagField.box} {tagField.rows} border border-neutral-300 bg-white px-1 py-[3px] transition-colors duration-100 data-[focus-within=true]:border-neutral-900 data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:data-[focus-within=true]:border-white dark:data-[invalid=true]:border-red-400"
			>
				<TagsInput.Tags class="contents">
					{#snippet children({ item })}
						<TagsInput.Tag
							class="{tagField.tag} cursor-default data-[focused=true]:bg-neutral-900 data-[focused=true]:text-white data-[duplicate=true]:outline-1 data-[duplicate=true]:outline-red-600 dark:data-[focused=true]:bg-white dark:data-[focused=true]:text-neutral-900 dark:data-[duplicate=true]:outline-red-400"
						>
							<span class={tagField.name}>{item.label}</span>
							<TagsInput.TagRemove
								class="{tagField.remove} opacity-60 transition-opacity duration-100 hover:opacity-100 data-pressed:opacity-40 data-pressed:duration-0"
							>
								<X class="size-3.5" />
							</TagsInput.TagRemove>
						</TagsInput.Tag>
					{/snippet}
				</TagsInput.Tags>
				<TagsInput.Input
					placeholder="Choose or type a topic…"
					class="min-w-40 flex-1 pointer-coarse:min-w-45 border-0 bg-transparent px-1 text-base sm:text-sm {tagField.input} pointer-coarse:px-0.5 text-neutral-900 outline-none placeholder:text-neutral-500 dark:text-white dark:placeholder:text-neutral-400"
				>
					{#snippet children({ props })}
						<ComboBox.Input {...props} />
					{/snippet}
				</TagsInput.Input>
			</TagsInput.Control>
			<ComboBox.Popover
				class="mt-1 w-(--trigger-width) overflow-auto border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
			>
				<ComboBox.List class={popupList.touch} emptyPlaceholder={empty}>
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
