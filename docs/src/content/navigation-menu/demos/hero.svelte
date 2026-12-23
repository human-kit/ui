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
		'no-underline outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:focus-visible:outline-white ';
	const entryClass =
		focusClass +
		'group inline-flex h-9 items-center gap-1 px-2 text-sm font-medium text-neutral-700 sm:px-3 ' +
		'hover:bg-neutral-100 active:bg-neutral-200 data-pressed:bg-neutral-200 data-[state=open]:not-data-pressed:bg-neutral-100 dark:text-neutral-200 ' +
		'dark:hover:bg-neutral-800 dark:active:bg-neutral-700 dark:data-pressed:bg-neutral-700 dark:data-[state=open]:not-data-pressed:bg-neutral-800';
	const linkClass =
		focusClass +
		'block p-3 hover:bg-neutral-100 active:bg-neutral-200 dark:hover:bg-neutral-800 dark:active:bg-neutral-700 data-active:font-medium';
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
	<NavigationMenu.List class="m-0 flex list-none gap-0 p-0 sm:gap-1">
		<NavigationMenu.Item class="mt-0">
			<NavigationMenu.Trigger class={entryClass}>
				Components
				<ChevronDown
					class="size-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[state=open]:rotate-180 motion-reduce:transition-none"
				/>
			</NavigationMenu.Trigger>
			<NavigationMenu.Content
				class="nav-panel grid w-[min(30rem,calc(100vw-2.75rem))] p-2 sm:grid-cols-2"
			>
				{@render links(components)}
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item class="mt-0">
			<NavigationMenu.Trigger class={entryClass}>
				Guides
				<ChevronDown
					class="size-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[state=open]:rotate-180 motion-reduce:transition-none"
				/>
			</NavigationMenu.Trigger>
			<NavigationMenu.Content class="nav-panel w-64 p-2">
				{@render links(guides)}
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item class="mt-0">
			<NavigationMenu.Link href="/docs/releases" class={entryClass}>Releases</NavigationMenu.Link>
		</NavigationMenu.Item>
	</NavigationMenu.List>
	<NavigationMenu.Viewport
		class="nav-viewport z-10 border border-neutral-200 bg-white shadow-lg dark:border-neutral-800 dark:bg-neutral-900"
	/>
</NavigationMenu.Root>

<style>
	/* The box moves and changes its size between two panels. */
	:global(.nav-viewport) {
		transform-origin: var(--transform-origin);
		transition:
			left 0.2s cubic-bezier(0.23, 1, 0.32, 1),
			top 0.2s cubic-bezier(0.23, 1, 0.32, 1),
			width 0.2s cubic-bezier(0.23, 1, 0.32, 1),
			height 0.2s cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(.nav-viewport[data-entering]) {
		animation: nav-fade 0.15s cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(.nav-viewport[data-exiting]) {
		animation: nav-leave 0.1s ease-out forwards;
	}

	/* The panels slide in the direction of the move. */
	:global(.nav-panel[data-activation-direction='right']) {
		--nav-slide: 4rem;
	}
	:global(.nav-panel[data-activation-direction='left']) {
		--nav-slide: -4rem;
	}
	:global(.nav-panel[data-activation-direction][data-entering]) {
		animation: nav-in 0.2s cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(.nav-panel[data-activation-direction][data-exiting]) {
		animation: nav-out 0.12s ease-out forwards;
	}

	@keyframes -global-nav-fade {
		from {
			opacity: 0;
			transform: scale(0.97);
		}
	}
	@keyframes -global-nav-leave {
		to {
			opacity: 0;
			transform: scale(0.98);
		}
	}
	@keyframes -global-nav-in {
		from {
			opacity: 0;
			transform: translateX(var(--nav-slide));
		}
	}
	@keyframes -global-nav-out {
		to {
			opacity: 0;
			transform: translateX(calc(var(--nav-slide) * -1));
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.nav-viewport),
		:global(.nav-viewport[data-entering]),
		:global(.nav-viewport[data-exiting]),
		:global(.nav-panel[data-activation-direction]) {
			animation: none !important;
			transition: none;
		}
	}
</style>
