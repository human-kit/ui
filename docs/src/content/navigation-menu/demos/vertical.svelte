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
		'outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:focus-visible:outline-white ';
	const entryClass =
		focusClass +
		'flex h-8 pointer-coarse:h-10 w-full items-center justify-between px-3 text-sm text-neutral-700 transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 ' +
		'data-[state=open]:not-data-pressed:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800 ' +
		'dark:data-pressed:bg-neutral-700 dark:data-[state=open]:not-data-pressed:bg-neutral-800';
	// The new panel fades in. The old one goes at once: two panels at the same time are hard to read.
	const panelClass =
		'transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:duration-0 ' +
		'data-switching:data-starting-style:opacity-0 ';
</script>

<!-- On a phone the menu is at the start, so the panel at its side has room in the box. -->
<div class="flex w-full justify-start sm:justify-center">
	<NavigationMenu.Root aria-label="Vertical demo" orientation="vertical" class="w-32 sm:w-36">
		<NavigationMenu.List class="border border-neutral-200 p-1 dark:border-neutral-800">
			{#each sections as { title, links } (title)}
				<NavigationMenu.Item>
					<NavigationMenu.Trigger class={entryClass}>
						{title}
						<ChevronRight class="size-4 rtl:-scale-x-100" />
					</NavigationMenu.Trigger>
					<NavigationMenu.Content class="{panelClass} w-32 p-1 sm:w-36">
						{#each links as link (link.href)}
							<NavigationMenu.Link href={link.href} class={entryClass}
								>{link.title}</NavigationMenu.Link
							>
						{/each}
					</NavigationMenu.Content>
				</NavigationMenu.Item>
			{/each}
			<NavigationMenu.Item>
				<NavigationMenu.Link href="/docs/about" class={entryClass}>About</NavigationMenu.Link>
			</NavigationMenu.Item>
		</NavigationMenu.List>
		<!-- At the start of the list: the first link is on the line of the first trigger. -->
		<NavigationMenu.Viewport
			anchor="list"
			offset={4}
			class="z-10 border border-neutral-200 bg-white shadow-md transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 dark:border-neutral-800 dark:bg-neutral-900"
		/>
	</NavigationMenu.Root>
</div>
