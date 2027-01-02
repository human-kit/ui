<script lang="ts">
	import { TagsInput } from '../index.js';

	let { value = $bindable([]) }: { value?: string[] } = $props();
</script>

<TagsInput.Root bind:value>
	<TagsInput.Label>Tags</TagsInput.Label>
	<TagsInput.Tags>
		{#snippet children({ item })}
			<TagsInput.Tag>{item.label}</TagsInput.Tag>
		{/snippet}
	</TagsInput.Tags>
	<TagsInput.Input />
</TagsInput.Root>
