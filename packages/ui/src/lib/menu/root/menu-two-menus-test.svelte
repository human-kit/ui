<script lang="ts">
	import { Menu } from '../index.js';
</script>

<!-- Two menus side by side: a test closes one and opens the other before the next frame. -->
<Menu.Root>
	<Menu.Trigger>First</Menu.Trigger>
	<Menu.Content>
		<Menu.Item value="alpha">Alpha</Menu.Item>
	</Menu.Content>
</Menu.Root>

<Menu.Root>
	<Menu.Trigger>Second</Menu.Trigger>
	<Menu.Content>
		<Menu.Item value="beta">Beta</Menu.Item>
	</Menu.Content>
</Menu.Root>
