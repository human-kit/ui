<script>
	import { Tree } from '@human-kit/ui/tree';
	import { files } from './data.js';

	let { tick = 0 } = $props();
</script>

{#snippet node(item)}
	<Tree.Item id={item.id} title={item.title}>
		{#if item.children}
			<Tree.Trigger aria-label="Toggle {item.title}">›</Tree.Trigger>
		{/if}
		<Tree.Label>{item.title} {tick}</Tree.Label>
		{#if item.children}
			<Tree.Children>
				{#each item.children as child (child.id)}
					{@render node(child)}
				{/each}
			</Tree.Children>
		{/if}
	</Tree.Item>
{/snippet}

<Tree.Root aria-label="Project files" selectionMode="single" defaultExpandedKeys={['documents']}>
	{#each files as item (item.id)}
		{@render node(item)}
	{/each}
</Tree.Root>
