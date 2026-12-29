<script lang="ts">
	import { Button, TagsInput } from '@human-kit/ui';
	import X from '@lucide/svelte/icons/x';

	let tags = $state(['design', 'svelte']);
	let cleared = $state<string[] | null>(null);
	let field = $state<HTMLInputElement | null>(null);

	function undo() {
		if (cleared) tags = cleared;
		cleared = null;
		field?.focus();
	}

	const action =
		'relative ms-auto shrink-0 text-xs font-medium text-neutral-900 underline-offset-4 outline-none transition-opacity duration-100 data-pressed:opacity-60 data-pressed:duration-0 after:absolute after:-inset-x-2 after:-inset-y-[5px] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-neutral-900 data-[disabled=true]:hidden pointer-coarse:after:-top-2 pointer-coarse:after:-bottom-5 dark:text-white dark:focus-visible:outline-white';
</script>

<TagsInput.Root
	bind:value={tags}
	onChange={(_, { reason, previous }) => (cleared = reason === 'clear' ? previous : null)}
	class="w-full max-w-sm"
>
	{#snippet children({ rejection })}
		<TagsInput.Label class="mb-1.5 block text-sm font-medium text-neutral-900 dark:text-white">
			Labels
		</TagsInput.Label>
		<TagsInput.Control
			class="flex min-h-8 cursor-text flex-wrap items-center gap-1 pointer-coarse:min-h-11 pointer-coarse:gap-x-1.5 pointer-coarse:gap-y-2 pointer-coarse:px-1.5 pointer-coarse:py-1.5 border border-neutral-300 bg-white py-[3px] px-1 transition-colors duration-100 data-[focus-within=true]:border-neutral-900 data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:data-[focus-within=true]:border-white dark:data-[invalid=true]:border-red-400"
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
				bind:element={field}
				aria-describedby="labels-help"
				placeholder={tags.length === 0 ? 'Add a label…' : undefined}
				class="min-w-12 flex-1 border-0 bg-transparent px-1 text-base sm:text-sm pointer-coarse:h-7.5 pointer-coarse:text-base text-neutral-900 outline-none placeholder:text-neutral-500 dark:text-white dark:placeholder:text-neutral-400"
			/>
		</TagsInput.Control>
		<div class="mt-1.5 flex items-start gap-4 text-xs text-neutral-500 dark:text-neutral-400">
			<p
				id="labels-help"
				class="data-[error=true]:text-red-600 dark:data-[error=true]:text-red-400"
				data-error={rejection !== null}
			>
				{rejection?.message ??
					(cleared
						? `${cleared.length} ${cleared.length === 1 ? 'label' : 'labels'} removed`
						: 'Press Enter or a comma to add a label.')}
			</p>
			{#if cleared}
				<Button.Root class={action} onclick={undo}>Undo</Button.Root>
			{:else}
				<TagsInput.Clear class={action} aria-label="Clear the labels">Clear</TagsInput.Clear>
			{/if}
		</div>
	{/snippet}
</TagsInput.Root>
