<script lang="ts">
	import { page } from '$app/state';
	import { Link } from '@human-kit/ui';

	const links = [
		{ title: 'Link', href: '/docs/link' },
		{ title: 'Button', href: '/docs/button' },
		{ title: 'Breadcrumbs', href: '/docs/breadcrumbs' }
	];
	const linkClass =
		'text-sm text-neutral-500 transition-[color,opacity] duration-100 data-[pressed=true]:opacity-60 data-[pressed=true]:duration-0 outline-none data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:data-[focus-visible=true]:outline-white data-[current=true]:text-neutral-900 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 data-[hovered=true]:text-neutral-900 dark:text-neutral-400 dark:data-[current=true]:text-white dark:data-[hovered=true]:text-white';
</script>

<nav aria-label="Example" class="flex flex-wrap items-center gap-6">
	{#each links as { title, href } (href)}
		<Link.Root {href} current={page.url.pathname === href} class={linkClass}>{title}</Link.Root>
	{/each}
	<Link.Root href="/docs/link" disabled class={linkClass}>Billing</Link.Root>
	<Link.Root href="https://github.com/human-kit/ui" external class={linkClass}>
		GitHub
		<span aria-hidden="true">↗</span>
		<span class="sr-only">(opens in a new tab)</span>
	</Link.Root>
</nav>
