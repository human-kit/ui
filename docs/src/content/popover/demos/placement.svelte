<script lang="ts">
	import { Popover } from '@human-kit/ui';
	import type { ExtendedPlacement } from '@human-kit/ui/primitives';

	const placements: ExtendedPlacement[] = ['top', 'bottom', 'left', 'right'];
</script>

<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
	{#each placements as placement (placement)}
		<Popover.Root>
			<Popover.Trigger
				class="inline-flex h-8 pointer-coarse:h-10 w-full items-center justify-center border border-neutral-300 bg-white px-3 text-sm text-neutral-700 outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-50 data-pressed:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white"
			>
				{placement}
			</Popover.Trigger>
			<Popover.Content
				{placement}
				offset={8}
				class="border border-neutral-200 bg-white p-3 shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
			>
				<p class="text-sm text-neutral-900 dark:text-white">
					Placed at <strong>{placement}</strong>
				</p>
			</Popover.Content>
		</Popover.Root>
	{/each}
</div>
