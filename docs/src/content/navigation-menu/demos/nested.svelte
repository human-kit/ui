<script lang="ts">
	import { NavigationMenu, type NavigationMenuRootProps } from '@human-kit/ui';

	const levels = [
		{
			title: 'Dates',
			links: [
				{ href: '/docs/calendar', title: 'Calendar' },
				{ href: '/docs/datepicker', title: 'DatePicker' },
				{ href: '/docs/daterangepicker', title: 'DateRangePicker' }
			]
		},
		{
			title: 'Lists',
			links: [
				{ href: '/docs/listbox', title: 'ListBox' },
				{ href: '/docs/select', title: 'Select' }
			]
		}
	];

	// One section of the second level is always open.
	const keepOpen: NavigationMenuRootProps['onChange'] = (value, details) => {
		if (value === null) details.cancel();
	};

	const focusClass =
		'outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:focus-visible:outline-white ';
	const entryClass =
		focusClass +
		'flex h-8 pointer-coarse:h-10 items-center px-3 text-sm text-neutral-700 transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 ' +
		'data-[state=open]:not-data-pressed:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800 ' +
		'dark:data-pressed:bg-neutral-700 dark:data-[state=open]:not-data-pressed:bg-neutral-800';
</script>

<NavigationMenu.Root aria-label="Demo with two levels">
	<NavigationMenu.List class="flex gap-1">
		<NavigationMenu.Item>
			<NavigationMenu.Trigger class={entryClass}>Pickers</NavigationMenu.Trigger>
			<NavigationMenu.Content
				class="z-10 h-36 w-80 border border-neutral-200 bg-white p-2 shadow-md transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 dark:border-neutral-800 dark:bg-neutral-900"
			>
				<NavigationMenu.Root
					orientation="vertical"
					defaultValue="Dates"
					onChange={keepOpen}
					class="relative h-full"
				>
					<NavigationMenu.List class="w-28">
						{#each levels as { title, links } (title)}
							<NavigationMenu.Item value={title}>
								<NavigationMenu.Trigger class="{entryClass} w-full">{title}</NavigationMenu.Trigger>
								<NavigationMenu.Content
									positioning={false}
									class="absolute inset-y-0 start-30 end-0 border-s border-neutral-200 ps-2 dark:border-neutral-800"
								>
									{#each links as link (link.href)}
										<NavigationMenu.Link href={link.href} class={entryClass}>
											{link.title}
										</NavigationMenu.Link>
									{/each}
								</NavigationMenu.Content>
							</NavigationMenu.Item>
						{/each}
					</NavigationMenu.List>
				</NavigationMenu.Root>
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item>
			<NavigationMenu.Link href="/docs/about" class={entryClass}>About</NavigationMenu.Link>
		</NavigationMenu.Item>
	</NavigationMenu.List>
</NavigationMenu.Root>
