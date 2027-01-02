<script>
	import { SearchField } from '@human-kit/ui/search-field';

	let { tick = 0 } = $props();
</script>

<SearchField.Root isDisabled={tick % 2 === 1}>
	<SearchField.Label>Search {tick}</SearchField.Label>
	<SearchField.Input />
	<SearchField.Clear />
</SearchField.Root>
