<script lang="ts">
	import { TagsInput } from '@human-kit/ui';
	import X from '@lucide/svelte/icons/x';

	let tags = $state(['design', 'svelte']);
</script>

<TagsInput.Root bind:value={tags} class="w-full max-w-sm">
	<TagsInput.Label class="mb-1.5 block text-sm font-medium text-neutral-900 dark:text-white">
		Labels
	</TagsInput.Label>
	<TagsInput.Control
		class="flex min-h-8 cursor-text flex-wrap items-center gap-1 pointer-coarse:min-h-10 pointer-coarse:gap-2 border border-neutral-300 bg-white py-[3px] ps-1 pe-8 pointer-coarse:pe-12 transition-colors data-[focus-within=true]:border-neutral-900 data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:data-[focus-within=true]:border-white dark:data-[invalid=true]:border-red-400 relative"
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
			placeholder={tags.length === 0 ? 'Add a label…' : undefined}
			class="min-w-12 flex-1 border-0 bg-transparent px-1 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 dark:text-white dark:placeholder:text-neutral-500"
		/>
		<TagsInput.Clear
			class="absolute end-1 top-1 inline-flex size-[22px] items-center justify-center pointer-coarse:size-8 pointer-coarse:after:absolute pointer-coarse:after:-inset-1 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 data-[disabled=true]:hidden dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
		>
			<X class="size-3.5" />
		</TagsInput.Clear>
	</TagsInput.Control>
	<p class="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
		Press Enter or a comma to add a label.
	</p>
</TagsInput.Root>
