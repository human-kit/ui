<script>
	import { Menu } from '@human-kit/ui/menu';

	let { tick = 0 } = $props();
	const noop = () => {};
</script>

<Menu.Root>
	<Menu.Trigger disabled={tick % 2 === 1}>Actions {tick}</Menu.Trigger>
	<Menu.Content>
		<Menu.Item onAction={noop}>Edit</Menu.Item>
		<Menu.Item onAction={noop}>Duplicate</Menu.Item>
		<Menu.Item onAction={noop}>Archive</Menu.Item>
		<Menu.Item onAction={noop}>Delete</Menu.Item>
	</Menu.Content>
</Menu.Root>
