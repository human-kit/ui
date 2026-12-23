<script lang="ts">
	import { Button, Menu, Select, ToggleGroup, Toolbar, Tooltip } from '@human-kit/ui';
	import Bold from '@lucide/svelte/icons/bold';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Italic from '@lucide/svelte/icons/italic';
	import Redo from '@lucide/svelte/icons/redo-2';
	import Underline from '@lucide/svelte/icons/underline';
	import Undo from '@lucide/svelte/icons/undo-2';

	const styles = [
		{ value: 'bold', label: 'Bold', icon: Bold },
		{ value: 'italic', label: 'Italic', icon: Italic },
		{ value: 'underline', label: 'Underline', icon: Underline }
	];
	const fonts = [
		{ id: 'sans', label: 'Sans' },
		{ id: 'serif', label: 'Serif' },
		{ id: 'mono', label: 'Mono' }
	];

	let font = $state<string | number | null>('sans');
	let steps = $state(2);
	let undone = $state(0);

	const itemClass =
		'inline-flex h-8 min-w-8 pointer-coarse:h-10 pointer-coarse:min-w-10 shrink-0 items-center justify-center gap-1 px-2 text-sm text-neutral-700 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 aria-disabled:opacity-40 aria-disabled:hover:bg-transparent data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white data-[selected=true]:data-pressed:bg-neutral-700 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900 dark:data-[selected=true]:data-pressed:bg-neutral-300 dark:data-[focus-visible=true]:outline-white';
	const panelClass =
		'min-w-36 border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900';
	// No enter motion for a menu, which a key opens many times.
	const menuClass =
		'transition-opacity duration-0 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:opacity-0 data-ending-style:duration-100';
	const listClass =
		'origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97';
	const optionClass =
		'group flex cursor-default items-center justify-between gap-2 px-2 py-1.5 text-sm text-neutral-700 outline-none data-highlighted:bg-neutral-100 data-focused:bg-neutral-100 dark:text-neutral-200 dark:data-highlighted:bg-neutral-800 dark:data-focused:bg-neutral-800';
	const lineClass = 'mx-1 h-5 w-px shrink-0 bg-neutral-200 dark:bg-neutral-700';
</script>

{#snippet undoButton(label: string, Icon: typeof Undo, disabled: boolean, onclick: () => void)}
	<Button.Root
		aria-label={label}
		title={label}
		{disabled}
		focusableWhenDisabled
		{onclick}
		class={itemClass}
	>
		<Icon class="size-4" />
	</Button.Root>
{/snippet}

<Toolbar.Root
	aria-label="Text formatting"
	class="flex max-w-full flex-wrap items-center gap-0.5 border border-neutral-300 bg-white p-1 dark:border-neutral-700 dark:bg-neutral-900"
>
	<Toolbar.Group aria-label="History" class="flex gap-0.5">
		{@render undoButton('Undo', Undo, steps === 0, () => (steps--, undone++))}
		{@render undoButton('Redo', Redo, undone === 0, () => (steps++, undone--))}
	</Toolbar.Group>

	<Toolbar.Separator class={lineClass} />

	<ToggleGroup.Root
		selectionMode="multiple"
		defaultValue={['bold']}
		aria-label="Text style"
		class="flex gap-0.5"
	>
		{#each styles as style (style.value)}
			<ToggleGroup.Item value={style.value} aria-label={style.label} class={itemClass}>
				<style.icon class="size-4" />
			</ToggleGroup.Item>
		{/each}
	</ToggleGroup.Root>

	<Toolbar.Separator class={lineClass} />

	<Select.Root bind:value={font} items={fonts} aria-label="Font">
		<Select.Trigger class={itemClass}>
			<Select.Value />
			<ChevronDown class="size-3.5" />
		</Select.Trigger>
		<Select.Popover class="{panelClass} {listClass}">
			<Select.List class="outline-none">
				{#each fonts as option (option.id)}
					<Select.Item id={option.id} class={optionClass}>
						{option.label}
						<Check class="invisible size-4 shrink-0 group-data-[selected=true]:visible" />
					</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>

	<Menu.Root>
		<Menu.Trigger class={itemClass}>
			Insert
			<ChevronDown class="size-3.5" />
		</Menu.Trigger>
		<Menu.Content class="{panelClass} {menuClass}">
			<Menu.Item class={optionClass}>Image</Menu.Item>
			<Menu.Item class={optionClass}>Table</Menu.Item>
			<Menu.Item class={optionClass}>Divider</Menu.Item>
		</Menu.Content>
	</Menu.Root>

	<Toolbar.Separator class={lineClass} />

	<input
		type="text"
		aria-label="Find in the text"
		placeholder="Find"
		class="h-8 w-28 pointer-coarse:h-10 border border-transparent bg-neutral-100 px-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus-visible:border-neutral-900 dark:bg-neutral-800 dark:text-white dark:placeholder:text-neutral-400 dark:focus-visible:border-white"
	/>

	<Tooltip.Root>
		<Tooltip.Trigger class={itemClass}>?</Tooltip.Trigger>
		<Tooltip.Content
			class="bg-neutral-900 px-2 py-1 text-xs text-white transition-opacity duration-125 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-80 data-instant:transition-none dark:bg-white dark:text-neutral-900"
		>
			Press the arrow keys to move in the toolbar
		</Tooltip.Content>
	</Tooltip.Root>
</Toolbar.Root>
