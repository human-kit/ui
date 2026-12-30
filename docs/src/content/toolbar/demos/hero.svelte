<script lang="ts">
	import { Button, Select, ToggleGroup, Toolbar } from '@human-kit/ui';
	import Bold from '@lucide/svelte/icons/bold';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Italic from '@lucide/svelte/icons/italic';
	import Redo from '@lucide/svelte/icons/redo-2';
	import Undo from '@lucide/svelte/icons/undo-2';
	import { listRow, popupList } from '../../demo-classes.js';

	const styles = [
		{ value: 'bold', label: 'Bold', icon: Bold },
		{ value: 'italic', label: 'Italic', icon: Italic }
	];
	const fonts = [
		{ id: 'sans', label: 'Sans', class: 'font-sans' },
		{ id: 'serif', label: 'Serif', class: 'font-serif' },
		{ id: 'mono', label: 'Mono', class: 'font-mono' }
	];

	type Format = { styles: (string | number)[]; font: string | number };

	let steps = $state.raw<Format[]>([{ styles: ['bold'], font: 'sans' }]);
	let step = $state(0);
	const format = $derived(steps[step]);

	function change(next: Partial<Format>) {
		steps = [...steps.slice(0, step + 1), { ...format, ...next }];
		step = steps.length - 1;
	}

	const itemClass =
		'inline-flex h-8 min-w-8 pointer-coarse:h-10 pointer-coarse:min-w-10 shrink-0 items-center justify-center gap-1 px-2 text-sm text-neutral-700 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 aria-disabled:opacity-40 aria-disabled:hover:bg-transparent data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white data-[selected=true]:data-pressed:bg-neutral-700 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900 dark:data-[selected=true]:data-pressed:bg-neutral-300 dark:data-[focus-visible=true]:outline-white';
	const panelClass =
		'min-w-36 border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900';
	const listClass =
		'origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97';
	const optionClass = `group flex cursor-default items-center justify-between gap-2 px-2 py-1.5 ${listRow.touch} text-sm text-neutral-700 outline-none data-focused:bg-neutral-100 ${listRow.press} dark:text-neutral-200 dark:data-focused:bg-neutral-800 forced-colors:data-focused:forced-color-adjust-none forced-colors:data-focused:bg-[Highlight] forced-colors:data-focused:text-[HighlightText]`;
	const lineClass = 'mx-1 h-5 w-px shrink-0 bg-neutral-200 dark:bg-neutral-700';
</script>

{#snippet historyButton(label: string, Icon: typeof Undo, disabled: boolean, onclick: () => void)}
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

<div class="flex w-full max-w-sm flex-col gap-4">
	<Toolbar.Root
		aria-label="Text formatting"
		class="flex w-fit items-center gap-0.5 border border-neutral-300 bg-white p-1 dark:border-neutral-700 dark:bg-neutral-900"
	>
		<ToggleGroup.Root
			selectionMode="multiple"
			value={format.styles}
			onChange={(styles) => change({ styles })}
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

		<Select.Root
			value={format.font}
			onChange={(font) => change({ font: font as string })}
			items={fonts}
			aria-label="Font"
		>
			<Select.Trigger class={itemClass}>
				<!-- The width of the longest name: the controls after it do not move. -->
				<Select.Value class="w-10 text-start" />
				<ChevronDown class="size-3.5" />
			</Select.Trigger>
			<Select.Popover class="{panelClass} {listClass}">
				<Select.List class="outline-none {popupList.touch}">
					{#each fonts as option (option.id)}
						<Select.Item id={option.id} class={optionClass}>
							{option.label}
							<Check class="invisible size-4 shrink-0 group-data-[selected=true]:visible" />
						</Select.Item>
					{/each}
				</Select.List>
			</Select.Popover>
		</Select.Root>

		<Toolbar.Separator class={lineClass} />

		<Toolbar.Group aria-label="History" class="flex gap-0.5">
			{@render historyButton('Undo', Undo, step === 0, () => step--)}
			{@render historyButton('Redo', Redo, step === steps.length - 1, () => step++)}
		</Toolbar.Group>
	</Toolbar.Root>

	<p
		class="text-base text-neutral-900 dark:text-white {fonts.find(({ id }) => id === format.font)
			?.class}"
		class:font-semibold={format.styles.includes('bold')}
		class:italic={format.styles.includes('italic')}
	>
		One tab stop for all of the controls, and the arrow keys to move between them.
	</p>
</div>
