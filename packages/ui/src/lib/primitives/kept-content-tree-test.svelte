<!-- A tree with a branch, for the keys that are expanded. -->
<script lang="ts">
	import { Tree } from '../tree/index.js';

	let { more }: { more: Record<string, unknown> } = $props();
</script>

<Tree.Root aria-label="Names" {...more}>
	<Tree.Item id="branch" textValue="branch">
		<Tree.ItemContent>branch</Tree.ItemContent>
		<Tree.Item id="leaf" textValue="leaf"><Tree.ItemContent>leaf</Tree.ItemContent></Tree.Item>
	</Tree.Item>
</Tree.Root>
