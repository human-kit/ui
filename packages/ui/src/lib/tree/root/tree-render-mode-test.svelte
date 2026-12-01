<script lang="ts">
	import Tree from '../index.js';
	import Item from './tree-render-mode-item-test.svelte';

	const folders = Array.from({ length: 50 }, (_, index) => ({
		id: `folder-${index + 1}`,
		title: `Folder ${index + 1}`,
		files: Array.from({ length: 4 }, (_, file) => ({
			id: `file-${index + 1}-${file + 1}`,
			title: `File ${index + 1}-${file + 1}`
		}))
	}));
</script>

<Tree.Root aria-label="Folders" items={folders} virtualizer={{ rowHeight: 24 }}>
	{#snippet children(folder: (typeof folders)[number])}
		<Item id={folder.id} title={folder.title}>
			{#each folder.files as file (file.id)}
				<Item id={file.id} title={file.title} />
			{/each}
		</Item>
	{/snippet}
</Tree.Root>
