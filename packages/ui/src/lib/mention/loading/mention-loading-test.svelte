<script lang="ts">
	import Mention from '../index.js';

	const triggers = [
		{
			char: '@',
			debounce: 0,
			items: async () => {
				throw new Error('offline');
			}
		}
	];
</script>

<Mention.Root {triggers}>
	<Mention.Input aria-label="Message" />
	<Mention.Popup>
		<Mention.Loading>
			Loading
			{#snippet error()}Could not load{/snippet}
		</Mention.Loading>
		<Mention.List>
			{#snippet children(item)}
				<Mention.Item {item}>{item.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
