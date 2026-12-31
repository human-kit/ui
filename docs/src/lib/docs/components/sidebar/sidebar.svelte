<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Collapsible } from '../collapsible';
	import { ChevronDown } from '@lucide/svelte';
	import { buttonVariants } from '../button/recipe';
	import NewBadge from '../new-badge/new-badge.svelte';
	import { isNew, type NavGroup } from '../../nav.js';

	interface Props {
		nav: NavGroup[];
		/** Route prefix the slugs live under. Default: '/docs'. */
		basePath?: string;
	}

	let { nav, basePath = '/docs' }: Props = $props();
</script>

<nav class="flex flex-col gap-4 py-6">
	{#each nav as group (group.label)}
		<!-- Each section is an independent collapsible, open by default (uncontrolled
		     via `defaultOpen`), so groups can be folded away without losing state. -->
		<Collapsible.Root defaultOpen>
			<Collapsible.Trigger
				class="group flex w-full items-center justify-between rounded-md px-3 text-sm font-normal transition-colors hover:text-foreground"
			>
				{group.label}
				<ChevronDown
					class="size-3.5 shrink-0 -rotate-90 transition-transform duration-200 group-data-open:rotate-0 text-muted-foreground"
				/>
			</Collapsible.Trigger>

			<Collapsible.Panel>
				<!-- Horizontal inset lives here (padding), NOT as `mx-*` on the
				     `w-full` items — a margin makes their box 100% + margin wide and
				     overflows/clips the rounded right edge.
				     `pl-5` = the item's own px-2 short of 28px, so its LABEL lands 1rem
				     right of the group label — the same indent the TOC gives its
				     headings under "On this page". -->
				<ul class="space-y-0.5 py-2 pr-0.5 pl-4">
					{#each group.items as item (item.slug)}
						{@const route = `${basePath}/${item.slug}`}
						<!-- Active check must not use the resolved href: under `paths.relative`
						     (the SvelteKit default) the resolved path is RELATIVE during SSR
						     (`../docs/...`), so it never equals the absolute
						     page.url.pathname and the highlight only appears after
						     hydration. Match the absolute route suffix instead. -->
						{@const active = page.url.pathname.replace(/\/$/, '').endsWith(route)}
						<li>
							<!-- One of our buttons, rendered as an anchor: Button.Root is a
							     native <button>, so navigation links use `buttonVariants` on an
							     <a> (same pattern as the header's GitHub link). Active = filled.
							     `resolve` needs a literal route prefix (typed routes), so the
							     `/docs/` here can't be the `basePath` variable. -->
							<a
								href={resolve(`/docs/${item.slug}`)}
								aria-current={active ? 'page' : undefined}
								data-pressed={active}
								class={`${buttonVariants({ variant: 'shadow' })} w-full justify-start text-sm!`}
							>
								<span class="truncate">{item.title}</span>
								{#if isNew(item)}
									<NewBadge class="ml-auto" />
								{/if}
							</a>
						</li>
					{/each}
				</ul>
			</Collapsible.Panel>
		</Collapsible.Root>
	{/each}
</nav>
