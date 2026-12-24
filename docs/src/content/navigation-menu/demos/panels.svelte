<script lang="ts">
	import { NavigationMenu } from '@human-kit/ui';

	const groups = [
		{
			title: 'Form',
			links: [
				{ href: '/docs/input', title: 'Input' },
				{ href: '/docs/checkbox', title: 'Checkbox' },
				{ href: '/docs/switch', title: 'Switch' }
			]
		},
		{
			title: 'Pickers',
			links: [
				{ href: '/docs/select', title: 'Select' },
				{ href: '/docs/combobox', title: 'ComboBox' },
				{ href: '/docs/calendar', title: 'Calendar' }
			]
		}
	];

	const focusClass =
		'outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:focus-visible:outline-white ';
	const entryClass =
		focusClass +
		'inline-flex h-8 pointer-coarse:h-10 items-center px-3 text-sm font-medium text-neutral-600 ' +
		'transition-colors duration-100 hover:text-neutral-900 data-pressed:bg-neutral-100 data-pressed:duration-0 dark:data-pressed:bg-neutral-800 data-active:text-neutral-900 data-[state=open]:text-neutral-900 ' +
		'dark:text-neutral-300 dark:hover:text-white dark:data-active:text-white dark:data-[state=open]:text-white';
	const linkClass =
		focusClass +
		'block px-3 py-1.5 text-sm text-neutral-700 transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700';
</script>

<NavigationMenu.Root
	aria-label="Demo with panels"
	class="relative border-b border-neutral-200 dark:border-neutral-800"
>
	<NavigationMenu.List class="flex">
		<NavigationMenu.Item>
			<NavigationMenu.Link href="/docs/navigation-menu" active class={entryClass}>
				Overview
			</NavigationMenu.Link>
		</NavigationMenu.Item>
		{#each groups as { title, links } (title)}
			<NavigationMenu.Item>
				<NavigationMenu.Trigger class={entryClass}>{title}</NavigationMenu.Trigger>
				<NavigationMenu.Content
					class="z-10 w-44 border border-neutral-200 bg-white p-1 shadow-md transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 data-switching:transition-none dark:border-neutral-800 dark:bg-neutral-900"
				>
					{#each links as link (link.href)}
						<NavigationMenu.Link href={link.href} class={linkClass}
							>{link.title}</NavigationMenu.Link
						>
					{/each}
				</NavigationMenu.Content>
			</NavigationMenu.Item>
		{/each}
	</NavigationMenu.List>
	<NavigationMenu.Indicator
		class="-bottom-px left-(--active-trigger-left) h-0.5 w-(--active-trigger-width) bg-neutral-900 transition-[left,width] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none dark:bg-white"
	/>
</NavigationMenu.Root>
