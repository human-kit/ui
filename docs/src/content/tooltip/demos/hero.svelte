<script lang="ts">
	import { Tooltip } from '@human-kit/ui';
</script>

<Tooltip.Root>
	<Tooltip.Trigger
		aria-label="Bold"
		class="inline-flex size-9 pointer-coarse:size-10 items-center justify-center border border-neutral-300 bg-white font-serif text-lg font-bold text-neutral-900 outline-none data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 transition-colors duration-100 data-[pressed=true]:duration-0 data-[hovered=true]:bg-neutral-100 data-[pressed=true]:bg-neutral-200 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:data-[focus-visible=true]:outline-white dark:data-[hovered=true]:bg-neutral-800 dark:data-[pressed=true]:bg-neutral-700"
	>
		B
	</Tooltip.Trigger>
	<Tooltip.Content
		class="bg-neutral-900 px-2 py-1 text-xs text-white transition-opacity duration-125 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-80 data-instant:duration-0 dark:bg-white dark:text-neutral-900"
	>
		Bold
		<Tooltip.Arrow
			class="size-2 rotate-45 bg-neutral-900 data-[placement=bottom]:-top-1 data-[placement=left]:-right-1 data-[placement=right]:-left-1 data-[placement=top]:-bottom-1 dark:bg-white"
		/>
	</Tooltip.Content>
</Tooltip.Root>
