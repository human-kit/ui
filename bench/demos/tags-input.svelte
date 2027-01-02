<script>
	import { TagsInput } from '@human-kit/ui/tags-input';

	let { tick = 0 } = $props();
</script>

<TagsInput.Root defaultValue={['design', 'svelte']} disabled={tick % 2 === 1}>
	<TagsInput.Label>Labels {tick}</TagsInput.Label>
	<TagsInput.Control>
		<TagsInput.Tags>
			{#snippet children({ item })}
				<TagsInput.Tag>
					<span>{item.label}</span>
					<TagsInput.TagRemove>×</TagsInput.TagRemove>
				</TagsInput.Tag>
			{/snippet}
		</TagsInput.Tags>
		<TagsInput.Input />
	</TagsInput.Control>
	<TagsInput.Clear aria-label="Clear the labels">Clear</TagsInput.Clear>
</TagsInput.Root>
