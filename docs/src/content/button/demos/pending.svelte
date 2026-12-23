<script lang="ts">
	import { Button } from '@human-kit/ui';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	let pending = $state(false);

	async function save() {
		pending = true;
		await new Promise((resolve) => setTimeout(resolve, 1500));
		pending = false;
	}
</script>

<Button.Root
	{pending}
	onclick={save}
	class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 data-hovered:bg-neutral-700 data-pressed:bg-neutral-600 data-pending:opacity-60 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:data-hovered:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:data-focus-visible:outline-white"
>
	{#snippet children({ pending })}
		<!-- The two labels share one cell, so the button keeps the width of the longer one. -->
		<span class="grid place-items-center *:[grid-area:1/1]">
			<span class={pending ? 'invisible' : ''}>Save changes</span>
			<span class={['flex items-center gap-2', !pending && 'invisible']}>
				<LoaderCircle class="size-4 animate-spin" /> Saving…
			</span>
		</span>
	{/snippet}
</Button.Root>
