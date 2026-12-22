<script lang="ts">
	import { ScrollArea } from '@human-kit/ui';

	const cities = ['Bogotá', 'Buenos Aires', 'Lima', 'Madrid', 'México', 'Montevideo', 'Santiago'];
</script>

<ScrollArea.Root orientation="horizontal" visibility="auto" class="w-72 max-w-full">
	<ScrollArea.Viewport
		aria-label="Cities"
		class="outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-white"
	>
		<ul class="m-0! flex w-max list-none! gap-3 p-0! pb-4!">
			{#each cities as city (city)}
				<li
					class="m-0! flex h-24 w-32 items-end border border-neutral-200 p-3 text-sm text-neutral-900 dark:border-neutral-800 dark:text-white"
				>
					{city}
				</li>
			{/each}
		</ul>
	</ScrollArea.Viewport>
	<ScrollArea.Scrollbar
		class="h-1.5 bg-neutral-200 pointer-coarse:h-5 pointer-coarse:p-0.5 dark:bg-neutral-800"
	>
		<ScrollArea.Thumb class="bg-neutral-900 dark:bg-white" />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
