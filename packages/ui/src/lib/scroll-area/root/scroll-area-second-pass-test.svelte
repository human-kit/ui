<!-- A trail that folds: a server renders the children of its root two times. -->
<script lang="ts">
	import { Breadcrumbs } from '../../breadcrumbs/index.js';
	import { ScrollArea } from '../index.js';

	let { before = false }: { before?: boolean } = $props();
</script>

{#snippet area()}
	<ScrollArea.Root orientation="horizontal">
		<ScrollArea.Viewport>
			<Breadcrumbs.List>
				{#each ['a', 'b', 'c', 'd'] as page, index (page)}
					<Breadcrumbs.Item>
						<Breadcrumbs.Link href="/{page}">{page}</Breadcrumbs.Link>
					</Breadcrumbs.Item>
					{#if index === 0}<Breadcrumbs.Ellipsis />{/if}
				{/each}
			</Breadcrumbs.List>
		</ScrollArea.Viewport>
	</ScrollArea.Root>
{/snippet}

{#if before}
	<ScrollArea.Root><ScrollArea.Viewport>x</ScrollArea.Viewport></ScrollArea.Root>
{/if}
<Breadcrumbs.Root maxItems={2}>{@render area()}</Breadcrumbs.Root>
