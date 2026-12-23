<script lang="ts">
	import { ScrollArea } from '@human-kit/ui';

	const rows = Array.from({ length: 30 }, (_, row) => row + 1);
	const columns = Array.from({ length: 12 }, (_, column) => column + 1);
</script>

<ScrollArea.Root
	orientation="both"
	visibility="always"
	class="w-80 max-w-full border border-neutral-200 dark:border-neutral-800"
>
	<ScrollArea.Viewport
		aria-label="Multiplication table"
		class="h-64 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
	>
		<table class="mr-2.5 mb-2.5 w-max text-sm tabular-nums text-neutral-900 dark:text-white">
			<tbody>
				{#each rows as row (row)}
					<tr class="border-b border-neutral-200 last:border-0 dark:border-neutral-800">
						{#each columns as column (column)}
							<td class="min-w-14 px-3 py-1.5 text-end">{row * column}</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</ScrollArea.Viewport>
	{#each ['vertical', 'horizontal'] as const as orientation (orientation)}
		<ScrollArea.Scrollbar
			{orientation}
			class="bg-neutral-100 p-0.5 data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:w-2.5 pointer-coarse:data-[orientation=horizontal]:h-5 pointer-coarse:data-[orientation=vertical]:w-5 dark:bg-neutral-900"
		>
			<ScrollArea.Thumb
				class="bg-neutral-400 transition-opacity duration-200 dark:bg-neutral-600"
			/>
		</ScrollArea.Scrollbar>
	{/each}
	<ScrollArea.Corner class="bg-neutral-100 dark:bg-neutral-900" />
</ScrollArea.Root>
