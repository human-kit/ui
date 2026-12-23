<script lang="ts">
	import { Breadcrumbs } from '@human-kit/ui';

	const linkClass =
		'rounded-sm text-neutral-600 underline decoration-neutral-300 underline-offset-4 dark:decoration-neutral-600 outline-none transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 hover:text-neutral-900 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 data-[current=true]:font-medium data-[current=true]:no-underline data-[current=true]:text-neutral-900 data-[disabled=true]:no-underline data-[disabled=true]:text-neutral-400 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[current=true]:text-white dark:data-[disabled=true]:text-neutral-600';
</script>

<Breadcrumbs.Root>
	<Breadcrumbs.List class="flex flex-wrap items-center gap-1.5 text-sm">
		<Breadcrumbs.Item class="flex items-center gap-1.5">
			<Breadcrumbs.Link href="/" class={linkClass} onclick={(event) => event.preventDefault()}>
				Home
			</Breadcrumbs.Link>
		</Breadcrumbs.Item>
		<Breadcrumbs.Item class="flex items-center gap-1.5">
			<Breadcrumbs.Separator class="text-neutral-400" />
			<Breadcrumbs.Link href="/docs/quick-start" disabled class={linkClass}>Docs</Breadcrumbs.Link>
		</Breadcrumbs.Item>
		<Breadcrumbs.Item class="flex items-center gap-1.5">
			<Breadcrumbs.Separator class="text-neutral-400" />
			<Breadcrumbs.Link
				href="/docs/breadcrumbs"
				current
				class={linkClass}
				onclick={(event) => event.preventDefault()}
			>
				Breadcrumbs
			</Breadcrumbs.Link>
		</Breadcrumbs.Item>
	</Breadcrumbs.List>
</Breadcrumbs.Root>
