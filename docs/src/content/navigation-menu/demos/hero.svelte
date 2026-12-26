<script lang="ts">
	import { NavigationMenu } from '@human-kit/ui';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	const components = [
		{ href: '/docs/menu', title: 'Menu', text: 'A list of actions on a button.' },
		{ href: '/docs/dialog', title: 'Dialog', text: 'A window above the page.' },
		{ href: '/docs/popover', title: 'Popover', text: 'A panel next to its trigger.' },
		{ href: '/docs/tooltip', title: 'Tooltip', text: 'A short description of a control.' }
	];
	const guides = [
		{ href: '/docs/quick-start', title: 'Quick start', text: 'Your first component.' },
		{ href: '/docs/accessibility', title: 'Accessibility', text: 'Keys, focus and names.' }
	];

	const focusClass =
		'outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:focus-visible:outline-white ';
	const entryClass =
		focusClass +
		'group inline-flex h-8 items-center gap-1 px-2 text-sm font-medium text-neutral-700 sm:px-3 pointer-coarse:h-10 ' +
		'transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 data-[state=open]:not-data-pressed:bg-neutral-100 dark:text-neutral-200 ' +
		'dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[state=open]:not-data-pressed:bg-neutral-800';
	const linkClass =
		focusClass +
		'block p-3 transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 data-active:font-medium';
	// The new panel fades in. The old one goes at once: two panels at the same time are hard to read.
	const panelClass =
		'transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:duration-0 ' +
		'data-switching:data-starting-style:opacity-0 ';
</script>

{#snippet links(items: typeof components)}
	{#each items as { href, title, text } (href)}
		<NavigationMenu.Link {href} class={linkClass}>
			<span class="block text-sm font-medium text-neutral-900 dark:text-white">{title}</span>
			<span class="block text-sm text-neutral-500 dark:text-neutral-400">{text}</span>
		</NavigationMenu.Link>
	{/each}
{/snippet}

<NavigationMenu.Root aria-label="Demo">
	<NavigationMenu.List class="flex sm:gap-1">
		<NavigationMenu.Item>
			<NavigationMenu.Trigger class={entryClass}>
				Components
				<ChevronDown
					class="size-4 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[state=open]:rotate-180 motion-reduce:transition-none"
				/>
			</NavigationMenu.Trigger>
			<NavigationMenu.Content
				class="{panelClass} grid w-[min(30rem,calc(100vw-2.75rem))] p-2 sm:grid-cols-2"
			>
				{@render links(components)}
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item>
			<NavigationMenu.Trigger class={entryClass}>
				Guides
				<ChevronDown
					class="size-4 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[state=open]:rotate-180 motion-reduce:transition-none"
				/>
			</NavigationMenu.Trigger>
			<NavigationMenu.Content class="{panelClass} w-64 p-2">
				{@render links(guides)}
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item>
			<NavigationMenu.Link href="/docs/releases" class={entryClass}>Releases</NavigationMenu.Link>
		</NavigationMenu.Item>
	</NavigationMenu.List>
	<NavigationMenu.Viewport
		class="z-10 border border-neutral-200 bg-white shadow-lg transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 dark:border-neutral-800 dark:bg-neutral-900"
	/>
</NavigationMenu.Root>
