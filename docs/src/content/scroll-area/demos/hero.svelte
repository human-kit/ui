<script lang="ts">
	import { ScrollArea } from '@human-kit/ui';

	const releases = Array.from({ length: 24 }, (_, index) => `Release 2.${24 - index}`);
</script>

<ScrollArea.Root class="w-64 max-w-full border border-neutral-200 dark:border-neutral-800">
	<ScrollArea.Viewport
		aria-label="Releases"
		class="area-fade max-h-64 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-inset dark:focus-visible:ring-white"
	>
		<ul class="m-0! list-none! p-4! text-sm text-neutral-900 dark:text-white">
			{#each releases as release (release)}
				<li
					class="m-0! border-b border-neutral-200 px-0! py-2 last:border-0 dark:border-neutral-800"
				>
					{release}
				</li>
			{/each}
		</ul>
	</ScrollArea.Viewport>
	<ScrollArea.Scrollbar class="w-2.5 p-0.5 transition-opacity duration-200 pointer-coarse:w-5">
		<ScrollArea.Thumb
			class="rounded-full bg-neutral-400 hover:bg-neutral-500 data-[dragging=true]:bg-neutral-600 dark:bg-neutral-600 dark:hover:bg-neutral-500 dark:data-[dragging=true]:bg-neutral-400"
		/>
	</ScrollArea.Scrollbar>
</ScrollArea.Root>

<style>
	/* Each fade is as long as the hidden content at that edge, and 32px at the most. */
	:global(.area-fade) {
		mask-image: linear-gradient(
			to bottom,
			transparent,
			black min(32px, var(--scroll-area-overflow-y-start)),
			black calc(100% - min(32px, var(--scroll-area-overflow-y-end))),
			transparent
		);
	}
</style>
