<script lang="ts">
	import * as TagsInput from '../index.parts.js';

	let { part }: { part: 'Label' | 'Control' | 'Tags' | 'TagRemove' | 'Input' | 'Clear' | 'Tag' } =
		$props();
</script>

{#if part === 'Tag'}
	<TagsInput.Root><TagsInput.Tag>Lost</TagsInput.Tag></TagsInput.Root>
{:else}
	{@const Part = TagsInput[part] as typeof TagsInput.Label}
	<Part />
{/if}
