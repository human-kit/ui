<script lang="ts">
	import { Popover } from '@human-kit/ui';
</script>

<div class="flex flex-wrap justify-center gap-4">
	<Popover.Root>
		<Popover.Trigger
			class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white"
		>
			Modal (default)
		</Popover.Trigger>
		<Popover.Content
			class="w-62.5 border border-neutral-200 bg-white p-4 shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
		>
			<h3 class="mb-2 font-semibold text-neutral-900 dark:text-white">Modal popover</h3>
			<p class="text-sm text-neutral-600 dark:text-neutral-300">
				Focus is trapped, scroll is locked, and outside content is hidden from assistive technology.
			</p>
		</Popover.Content>
	</Popover.Root>

	<Popover.Root>
		<Popover.Trigger
			class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center border border-neutral-300 bg-white px-3 text-sm text-neutral-700 outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-50 data-pressed:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white"
		>
			Non-modal
		</Popover.Trigger>
		<Popover.Content
			nonModal
			class="w-62.5 border border-neutral-200 bg-white p-4 shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
		>
			<h3 class="mb-2 font-semibold text-neutral-900 dark:text-white">Non-modal popover</h3>
			<p class="text-sm text-neutral-600 dark:text-neutral-300">
				You can keep interacting with the rest of the page. Closes when focus leaves it.
			</p>
		</Popover.Content>
	</Popover.Root>
</div>
