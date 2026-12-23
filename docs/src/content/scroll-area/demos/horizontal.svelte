<script lang="ts">
	import { ScrollArea } from '@human-kit/ui';

	const cities = ['Bogotá', 'Buenos Aires', 'Lima', 'Madrid', 'México', 'Montevideo', 'Santiago'];
</script>

<ScrollArea.Root orientation="horizontal" visibility="auto" class="w-72 max-w-full">
	<ScrollArea.Viewport
		aria-label="Cities"
		class="outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
	>
		<ul class="flex w-max gap-3 pb-4">
			{#each cities as city (city)}
				<li
					class="flex h-24 w-32 items-end border border-neutral-200 p-3 text-sm text-neutral-900 dark:border-neutral-800 dark:text-white"
				>
					{city}
				</li>
			{/each}
		</ul>
	</ScrollArea.Viewport>
	<ScrollArea.Scrollbar
		class="h-1.5 bg-neutral-200 pointer-coarse:h-5 pointer-coarse:p-0.5 dark:bg-neutral-800"
	>
		<ScrollArea.Thumb class="bg-neutral-900 transition-opacity duration-200 dark:bg-white" />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
