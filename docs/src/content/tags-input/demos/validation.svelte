<script lang="ts">
	import { TagsInput } from '@human-kit/ui';
	import X from '@lucide/svelte/icons/x';

	let emails = $state(['ada@example.com']);

	function validate(email: string) {
		return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || `${email} is not an email address`;
	}
</script>

<TagsInput.Root
	bind:value={emails}
	{validate}
	max={4}
	delimiters={[',', ';', ' ']}
	normalize={(email) => email.trim().toLowerCase()}
	addOnBlur
	editable
	class="w-full max-w-sm"
>
	{#snippet children({ rejection })}
		<TagsInput.Label class="mb-1.5 block text-sm font-medium text-neutral-900 dark:text-white">
			Invite people
		</TagsInput.Label>
		<TagsInput.Control
			class="flex min-h-8 cursor-text flex-wrap items-center gap-1 pointer-coarse:min-h-11 pointer-coarse:gap-x-1.5 pointer-coarse:gap-y-2 pointer-coarse:px-1.5 pointer-coarse:py-1.5 border border-neutral-300 bg-white px-1 py-[3px] transition-colors duration-100 data-[focus-within=true]:border-neutral-900 data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:data-[focus-within=true]:border-white dark:data-[invalid=true]:border-red-400"
		>
			<TagsInput.Tags class="contents">
				{#snippet children({ item })}
					<TagsInput.Tag
						class="inline-flex max-w-full cursor-default items-center gap-1 bg-neutral-100 py-0.5 ps-2 pe-1 pointer-coarse:h-7.5 pointer-coarse:gap-0.5 pointer-coarse:py-0 pointer-coarse:ps-2.5 pointer-coarse:pe-0.5 text-xs text-neutral-700 data-[editing=true]:pe-2 pointer-coarse:data-[editing=true]:pe-2.5 data-[editing=true]:outline-1 data-[editing=true]:outline-neutral-900 data-[focused=true]:bg-neutral-900 data-[focused=true]:text-white data-[duplicate=true]:outline-1 data-[duplicate=true]:outline-red-600 dark:bg-neutral-800 dark:text-neutral-200 dark:data-[editing=true]:outline-white dark:data-[focused=true]:bg-white dark:data-[focused=true]:text-neutral-900 dark:data-[duplicate=true]:outline-red-400"
						editClass="field-sizing-content min-w-8 max-w-full border-0 bg-transparent p-0 text-xs outline-none pointer-coarse:text-base"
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
				inputmode="email"
				aria-describedby="invite-help"
				class="min-w-24 flex-1 border-0 bg-transparent px-1 text-base sm:text-sm pointer-coarse:h-7.5 pointer-coarse:text-base text-neutral-900 outline-none dark:text-white"
			/>
		</TagsInput.Control>
		<p
			id="invite-help"
			class="mt-1.5 text-xs text-neutral-500 data-[error=true]:text-red-600 dark:text-neutral-400 dark:data-[error=true]:text-red-400"
			data-error={rejection !== null}
		>
			{rejection?.message ?? `${emails.length} of 4 people. Paste a list to add many.`}
		</p>
	{/snippet}
</TagsInput.Root>
