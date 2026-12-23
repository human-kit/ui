<script lang="ts">
	import { Button, ToggleGroup, Toolbar } from '@human-kit/ui';
	import Circle from '@lucide/svelte/icons/circle';
	import MousePointer from '@lucide/svelte/icons/mouse-pointer-2';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Square from '@lucide/svelte/icons/square';
	import Trash from '@lucide/svelte/icons/trash-2';

	const tools = [
		{ value: 'select', label: 'Select', icon: MousePointer },
		{ value: 'pen', label: 'Pen', icon: Pencil },
		{ value: 'square', label: 'Square', icon: Square },
		{ value: 'circle', label: 'Circle', icon: Circle }
	];

	const itemClass =
		'inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-700 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white data-[selected=true]:data-pressed:bg-neutral-700 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900 dark:data-[selected=true]:data-pressed:bg-neutral-300 dark:data-[focus-visible=true]:outline-white';
</script>

<Toolbar.Root
	orientation="vertical"
	aria-label="Drawing tools"
	class="flex w-fit flex-col gap-0.5 border border-neutral-300 bg-white p-1 dark:border-neutral-700 dark:bg-neutral-900"
>
	<ToggleGroup.Root
		orientation="vertical"
		defaultValue={['select']}
		disallowEmptySelection
		aria-label="Tool"
		class="flex flex-col gap-0.5"
	>
		{#each tools as tool (tool.value)}
			<ToggleGroup.Item value={tool.value} aria-label={tool.label} class={itemClass}>
				<tool.icon class="size-4" />
			</ToggleGroup.Item>
		{/each}
	</ToggleGroup.Root>
	<Toolbar.Separator class="my-1 h-px bg-neutral-200 dark:bg-neutral-700" />
	<Button.Root aria-label="Delete the shape" class={itemClass}>
		<Trash class="size-4" />
	</Button.Root>
</Toolbar.Root>
