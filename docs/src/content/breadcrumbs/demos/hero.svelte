<script lang="ts">
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { Breadcrumbs } from '@human-kit/ui';

	const pages = [
		{ href: '/', title: 'Home' },
		{ href: '/docs/quick-start', title: 'Docs' },
		{ href: '/docs/accessibility', title: 'Accessibility' }
	];

	const linkClass =
		'rounded-sm text-neutral-600 underline decoration-neutral-300 underline-offset-4 dark:decoration-neutral-600 outline-none transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 hover:text-neutral-900 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 data-[current=true]:font-medium data-[current=true]:no-underline data-[current=true]:text-neutral-900 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[current=true]:text-white';
</script>

{#snippet separator()}
	<Breadcrumbs.Separator class="text-neutral-400">
		<ChevronRightIcon class="size-3.5 rtl:-scale-x-100" />
	</Breadcrumbs.Separator>
{/snippet}

<Breadcrumbs.Root>
	<Breadcrumbs.List class="flex flex-wrap items-center gap-1.5 text-sm">
		<!-- The separator is before the link, so a line never ends with it when the trail wraps. -->
		{#each pages as page, index (page.href)}
			<Breadcrumbs.Item class="flex items-center gap-1.5">
				{#if index > 0}
					{@render separator()}
				{/if}
				<Breadcrumbs.Link
					href={page.href}
					class={linkClass}
					onclick={(event) => event.preventDefault()}
				>
					{page.title}
				</Breadcrumbs.Link>
			</Breadcrumbs.Item>
		{/each}
		<Breadcrumbs.Item class="flex items-center gap-1.5">
			{@render separator()}
			<Breadcrumbs.Link current class={linkClass}>Breadcrumbs</Breadcrumbs.Link>
		</Breadcrumbs.Item>
	</Breadcrumbs.List>
</Breadcrumbs.Root>
