<script lang="ts">
	import { Tooltip } from '@human-kit/ui';

	const tools = [
		{ label: 'Bold', glyph: 'B', class: 'font-bold' },
		{ label: 'Italic', glyph: 'I', class: 'italic' },
		{ label: 'Underline', glyph: 'U', class: 'underline' },
		{ label: 'Strikethrough', glyph: 'S', class: 'line-through' }
	];
</script>

<Tooltip.Provider delay={400}>
	<div class="flex gap-1">
		{#each tools as tool (tool.label)}
			<Tooltip.Root>
				<Tooltip.Trigger
					aria-label={tool.label}
					class="inline-flex size-9 pointer-coarse:size-10 items-center justify-center border border-neutral-300 bg-white font-serif text-lg text-neutral-900 outline-none data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 transition-colors duration-100 data-[pressed=true]:duration-0 data-[hovered=true]:bg-neutral-100 data-[pressed=true]:bg-neutral-200 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:data-[focus-visible=true]:outline-white dark:data-[hovered=true]:bg-neutral-800 dark:data-[pressed=true]:bg-neutral-700 {tool.class}"
				>
					{tool.glyph}
				</Tooltip.Trigger>
				<Tooltip.Content
					placement="bottom"
					class="bg-neutral-900 px-2 py-1 text-xs text-white transition-opacity duration-125 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-80 data-instant:duration-0 dark:bg-white dark:text-neutral-900"
				>
					{tool.label}
				</Tooltip.Content>
			</Tooltip.Root>
		{/each}
	</div>
</Tooltip.Provider>
