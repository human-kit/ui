<script lang="ts">
	import { ScrollArea } from '@human-kit/ui';

	const releases = Array.from({ length: 24 }, (_, index) => `Release 2.${24 - index}`);
</script>

<!-- The ring is on the root: the fade of the viewport also takes the ring of the viewport away. -->
<ScrollArea.Root
	class="w-64 max-w-full border border-neutral-200 has-focus-visible:outline-2 has-focus-visible:outline-neutral-900 dark:border-neutral-800 dark:has-focus-visible:outline-white"
>
	<ScrollArea.Viewport aria-label="Releases" class="area-fade max-h-64 outline-none">
		<ul class="p-4 text-sm text-neutral-900 dark:text-white">
			{#each releases as release (release)}
				<li class="border-b border-neutral-200 py-2 last:border-0 dark:border-neutral-800">
					{release}
				</li>
			{/each}
		</ul>
	</ScrollArea.Viewport>
	<!-- The bar stays thin on a touch screen. The `after` of the thumb makes only the press area larger. -->
	<ScrollArea.Scrollbar class="w-2.5 p-0.5 transition-opacity duration-200">
		<ScrollArea.Thumb
			class="relative pointer-coarse:after:absolute pointer-coarse:after:inset-y-0 pointer-coarse:after:-start-5 pointer-coarse:after:-end-0.5 rounded-full bg-neutral-400 transition-colors duration-100 hover:bg-neutral-500 data-[dragging=true]:bg-neutral-600 data-[dragging=true]:duration-0 dark:bg-neutral-600 dark:hover:bg-neutral-500 dark:data-[dragging=true]:bg-neutral-400"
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
