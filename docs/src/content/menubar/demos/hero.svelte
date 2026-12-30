<script lang="ts">
	import { Menubar } from '@human-kit/ui';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { listRow } from '../../demo-classes.js';

	let lastAction = $state('—');
	let wordWrap = $state(true);
	let minimap = $state(false);
	let theme = $state('system');

	const triggerClass =
		'inline-flex h-8 pointer-coarse:h-10 cursor-default items-center px-3 text-sm text-neutral-700 outline-none ' +
		'focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 ' +
		'data-hovered:bg-neutral-100 data-[state=open]:bg-neutral-900 data-[state=open]:text-white ' +
		'data-[state=closed]:data-pressed:bg-neutral-200 dark:data-[state=closed]:data-pressed:bg-neutral-700 data-disabled:opacity-40 dark:text-neutral-200 dark:data-hovered:bg-neutral-800 ' +
		'dark:focus-visible:outline-white dark:data-[state=open]:bg-white ' +
		'dark:data-[state=open]:text-neutral-900';
	const contentClass =
		'min-w-52 border border-neutral-200 bg-white p-1 shadow-md outline-none ' +
		'dark:border-neutral-800 dark:bg-neutral-900 ' +
		'transition-opacity duration-100 data-ending-style:opacity-0 data-instant:duration-0';
	const itemClass =
		`flex cursor-default items-center gap-2 px-2 py-1.5 ${listRow.touch} text-sm text-neutral-700 outline-none ` +
		'data-pressed:opacity-80 data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-neutral-900 ' +
		'data-highlighted:text-white dark:text-neutral-200 dark:data-highlighted:bg-white ' +
		'dark:data-highlighted:text-neutral-900';
	const separatorClass = 'my-1 h-px bg-neutral-200 dark:bg-neutral-800';
	const labelClass = 'px-2 py-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400';
	const keysClass = 'ml-auto pl-6 text-xs opacity-60';
	// The indicator is in the DOM only while the item is checked: the slot keeps the width.
	const slotClass = 'inline-flex size-4 shrink-0 items-center justify-center';
</script>

{#snippet action(name: string, keys?: string)}
	<Menubar.Item class={itemClass} textValue={name} onAction={() => (lastAction = name)}>
		{name}
		{#if keys}<span class={keysClass}>{keys}</span>{/if}
	</Menubar.Item>
{/snippet}

<div class="flex w-full max-w-md flex-col items-center gap-4">
	<Menubar.Root
		aria-label="Editor"
		class="flex w-full border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900"
	>
		<Menubar.Menu value="file">
			<Menubar.Trigger class={triggerClass}>File</Menubar.Trigger>
			<Menubar.Content class={contentClass}>
				{@render action('New file', 'Ctrl+N')}
				{@render action('Open file', 'Ctrl+O')}
				<Menubar.SubmenuRoot>
					<Menubar.SubmenuTrigger class={itemClass}>
						Share
						<ChevronRight class="ml-auto size-4 rtl:-scale-x-100" />
					</Menubar.SubmenuTrigger>
					<Menubar.Content class={contentClass}>
						{@render action('Copy link')}
						{@render action('Send an email')}
					</Menubar.Content>
				</Menubar.SubmenuRoot>
				<Menubar.Separator class={separatorClass} />
				{@render action('Print', 'Ctrl+P')}
			</Menubar.Content>
		</Menubar.Menu>

		<Menubar.Menu value="edit">
			<Menubar.Trigger class={triggerClass}>Edit</Menubar.Trigger>
			<Menubar.Content class={contentClass}>
				{@render action('Undo', 'Ctrl+Z')}
				<Menubar.Item class={itemClass} disabled>
					Redo
					<span class={keysClass}>Ctrl+Y</span>
				</Menubar.Item>
				<Menubar.Separator class={separatorClass} />
				{@render action('Cut', 'Ctrl+X')}
				{@render action('Copy', 'Ctrl+C')}
				{@render action('Paste', 'Ctrl+V')}
			</Menubar.Content>
		</Menubar.Menu>

		<Menubar.Menu value="view">
			<Menubar.Trigger class={triggerClass}>View</Menubar.Trigger>
			<Menubar.Content class={contentClass}>
				<Menubar.CheckboxItem class={itemClass} bind:checked={wordWrap}>
					<span class={slotClass}><Menubar.ItemIndicator /></span>
					Word wrap
				</Menubar.CheckboxItem>
				<Menubar.CheckboxItem class={itemClass} bind:checked={minimap}>
					<span class={slotClass}><Menubar.ItemIndicator /></span>
					Minimap
				</Menubar.CheckboxItem>
				<Menubar.Separator class={separatorClass} />
				<Menubar.RadioGroup bind:value={theme}>
					<Menubar.GroupLabel class={labelClass}>Theme</Menubar.GroupLabel>
					{#each ['system', 'light', 'dark'] as value (value)}
						<Menubar.RadioItem class={itemClass + ' capitalize'} {value}>
							<span class={slotClass}>
								<Menubar.ItemIndicator>
									<span class="block size-1.5 rounded-full bg-current"></span>
								</Menubar.ItemIndicator>
							</span>
							{value}
						</Menubar.RadioItem>
					{/each}
				</Menubar.RadioGroup>
			</Menubar.Content>
		</Menubar.Menu>

		<Menubar.Menu value="help" disabled>
			<Menubar.Trigger class={triggerClass}>Help</Menubar.Trigger>
			<Menubar.Content class={contentClass}>
				{@render action('Shortcuts')}
			</Menubar.Content>
		</Menubar.Menu>
	</Menubar.Root>

	<p class="text-sm text-neutral-500 dark:text-neutral-400">Last action: {lastAction}</p>
</div>
