<script lang="ts">
	import { Menu } from '@human-kit/ui';
	import { listRow } from '../../demo-classes.js';

	let sort = $state('name');
	let showGrid = $state(true);
	let showRulers = $state(false);
	let wordWrap = $state(false);

	const triggerClass =
		'inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white';
	const contentClass =
		'min-w-48 border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900 transition-opacity duration-100 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:opacity-0';
	const itemClass =
		'flex cursor-default items-center gap-2 py-1.5 pr-2 pl-1 text-sm text-neutral-900 outline-none ' +
		`${listRow.touch} ` +
		'data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-neutral-100 ' +
		'dark:text-neutral-100 dark:data-highlighted:bg-neutral-800 ' +
		'forced-colors:data-highlighted:forced-color-adjust-none forced-colors:data-highlighted:bg-[Highlight] ' +
		'forced-colors:data-highlighted:text-[HighlightText]';
	// The indicator is in the DOM only while the item is checked: the slot keeps the width.
	const slotClass = 'inline-flex size-4 shrink-0 items-center justify-center';
	const labelClass = 'px-2 py-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400';

	const sortLabels: Record<string, string> = { name: 'Name', date: 'Date modified', size: 'Size' };
</script>

<!-- The values sit before the triggers, so an open menu does not cover them. -->
<div class="flex flex-wrap items-start justify-center gap-x-10 gap-y-4">
	<dl
		class="grid min-w-48 grid-cols-[auto_auto] gap-x-4 gap-y-1 text-sm text-neutral-500 dark:text-neutral-400"
	>
		<dt>Sort by</dt>
		<dd class="text-neutral-900 dark:text-neutral-100">
			{sortLabels[sort]}
		</dd>
		<dt>Show grid</dt>
		<dd class="text-neutral-900 dark:text-neutral-100">
			{showGrid ? 'On' : 'Off'}
		</dd>
		<dt>Show rulers</dt>
		<dd class="text-neutral-900 dark:text-neutral-100">
			{showRulers ? 'On' : 'Off'}
		</dd>
		<dt>Word wrap</dt>
		<dd class="text-neutral-900 dark:text-neutral-100">
			{wordWrap ? 'On' : 'Off'}
		</dd>
	</dl>
	<div class="flex gap-3">
		<Menu.Root>
			<Menu.Trigger class={triggerClass}>Sort</Menu.Trigger>
			<Menu.Content class={contentClass}>
				<Menu.RadioGroup bind:value={sort}>
					<Menu.GroupLabel class={labelClass}>Sort by</Menu.GroupLabel>
					{#each Object.entries(sortLabels) as [value, label] (value)}
						<Menu.RadioItem class={itemClass} {value}>
							<span class={slotClass}>
								<Menu.ItemIndicator>
									<span class="block size-1.5 rounded-full bg-current"></span>
								</Menu.ItemIndicator>
							</span>
							{label}
						</Menu.RadioItem>
					{/each}
				</Menu.RadioGroup>
			</Menu.Content>
		</Menu.Root>

		<Menu.Root>
			<Menu.Trigger class={triggerClass}>View</Menu.Trigger>
			<Menu.Content class={contentClass}>
				<Menu.CheckboxItem class={itemClass} bind:checked={showGrid}>
					<span class={slotClass}><Menu.ItemIndicator /></span>
					Show grid
				</Menu.CheckboxItem>
				<Menu.CheckboxItem class={itemClass} bind:checked={showRulers}>
					<span class={slotClass}><Menu.ItemIndicator /></span>
					Show rulers
				</Menu.CheckboxItem>
				<Menu.CheckboxItem class={itemClass} bind:checked={wordWrap}>
					<span class={slotClass}><Menu.ItemIndicator /></span>
					Word wrap
				</Menu.CheckboxItem>
			</Menu.Content>
		</Menu.Root>
	</div>
</div>
