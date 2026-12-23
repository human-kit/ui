<script lang="ts">
	import { NavigationMenu } from '@human-kit/ui';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	const sections = [
		{
			title: 'Overlays',
			links: [
				{ href: '/docs/dialog', title: 'Dialog' },
				{ href: '/docs/drawer', title: 'Drawer' },
				{ href: '/docs/popover', title: 'Popover' }
			]
		},
		{
			title: 'Structure',
			links: [
				{ href: '/docs/tabs', title: 'Tabs' },
				{ href: '/docs/accordion', title: 'Accordion' }
			]
		}
	];

	const focusClass =
		'no-underline outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:focus-visible:outline-white ';
	const entryClass =
		focusClass +
		'flex h-9 w-full items-center justify-between px-3 text-sm text-neutral-700 hover:bg-neutral-100 active:bg-neutral-200 data-pressed:bg-neutral-200 ' +
		'data-[state=open]:not-data-pressed:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800 ' +
		'dark:active:bg-neutral-700 dark:data-pressed:bg-neutral-700 dark:data-[state=open]:not-data-pressed:bg-neutral-800';
</script>

<!-- On a phone the menu is at the start, so the panel at its side has room in the box. -->
<div class="flex w-full justify-start sm:justify-center">
	<NavigationMenu.Root aria-label="Vertical demo" orientation="vertical" class="w-32 sm:w-36">
		<NavigationMenu.List
			class="m-0 list-none border border-neutral-200 p-1 dark:border-neutral-800"
		>
			{#each sections as { title, links } (title)}
				<NavigationMenu.Item class="mt-0">
					<NavigationMenu.Trigger class={entryClass}>
						{title}
						<ChevronRight class="size-4 rtl:-scale-x-100" />
					</NavigationMenu.Trigger>
					<NavigationMenu.Content class="w-32 p-1 sm:w-36">
						{#each links as link (link.href)}
							<NavigationMenu.Link href={link.href} class={entryClass}
								>{link.title}</NavigationMenu.Link
							>
						{/each}
					</NavigationMenu.Content>
				</NavigationMenu.Item>
			{/each}
			<NavigationMenu.Item class="mt-0">
				<NavigationMenu.Link href="/docs/about" class={entryClass}>About</NavigationMenu.Link>
			</NavigationMenu.Item>
		</NavigationMenu.List>
		<!-- At the start of the list: the first link is on the line of the first trigger. -->
		<NavigationMenu.Viewport
			anchor="list"
			offset={4}
			class="z-10 border border-neutral-200 bg-white shadow-md transition-[top,height] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none dark:border-neutral-800 dark:bg-neutral-900"
		/>
	</NavigationMenu.Root>
</div>
