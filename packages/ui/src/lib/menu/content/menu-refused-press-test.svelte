<script lang="ts">
	import { Menu } from '../index.js';

	type Props = { onPagePress?: () => void };

	let { onPagePress }: Props = $props();
</script>

<Menu.Root
	onOpenChange={(open, details) => {
		if (!open && details.reason !== 'escape-key') details.cancel();
	}}
>
	<Menu.Trigger>File</Menu.Trigger>
	<Menu.Content>
		<Menu.Item>New</Menu.Item>
	</Menu.Content>
</Menu.Root>

<button type="button" style="position: fixed; right: 8px; bottom: 8px" onclick={onPagePress}>
	Page
</button>
