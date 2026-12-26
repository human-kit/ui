<script lang="ts">
	import { Button, ToggleGroup, Toolbar } from '@human-kit/ui';
	import Circle from '@lucide/svelte/icons/circle';
	import Square from '@lucide/svelte/icons/square';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Triangle from '@lucide/svelte/icons/triangle';

	const shapes = [
		{ value: 'square', label: 'Square', icon: Square },
		{ value: 'circle', label: 'Circle', icon: Circle },
		{ value: 'triangle', label: 'Triangle', icon: Triangle }
	];

	let selected = $state<(string | number)[]>(['square']);
	const shape = $derived(shapes.find(({ value }) => value === selected[0]));

	const itemClass =
		'inline-flex size-8 pointer-coarse:size-10 items-center justify-center text-neutral-700 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 aria-disabled:opacity-40 aria-disabled:hover:bg-transparent data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white data-[selected=true]:data-pressed:bg-neutral-700 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900 dark:data-[selected=true]:data-pressed:bg-neutral-300 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex items-stretch gap-4">
	<Toolbar.Root
		orientation="vertical"
		aria-label="Drawing"
		class="flex w-fit flex-col gap-0.5 border border-neutral-300 bg-white p-1 dark:border-neutral-700 dark:bg-neutral-900"
	>
		<ToggleGroup.Root
			orientation="vertical"
			bind:value={selected}
			aria-label="Shape"
			class="flex flex-col gap-0.5"
		>
			{#each shapes as { value, label, icon: Icon } (value)}
				<ToggleGroup.Item {value} aria-label={label} class={itemClass}>
					<Icon class="size-4" />
				</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
		<Toolbar.Separator class="my-1 h-px bg-neutral-200 dark:bg-neutral-700" />
		<Button.Root
			aria-label="Delete the shape"
			disabled={!shape}
			focusableWhenDisabled
			onclick={() => (selected = [])}
			class={itemClass}
		>
			<Trash class="size-4" />
		</Button.Root>
	</Toolbar.Root>

	<div
		class="grid w-44 place-items-center border border-neutral-200 text-neutral-900 dark:border-neutral-800 dark:text-white"
	>
		{#if shape}
			<shape.icon class="size-20" strokeWidth={1} aria-hidden="true" />
		{/if}
	</div>
</div>
