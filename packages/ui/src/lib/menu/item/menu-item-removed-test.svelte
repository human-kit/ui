<script lang="ts">
	import { Menu } from '../index.js';

	let { gone = false }: { gone?: boolean } = $props();
</script>

<Menu.Root closeOnSelect={false}>
	<Menu.Trigger>Open</Menu.Trigger>
	<Menu.Content>
		{#if !gone}<Menu.Item id="first">First</Menu.Item>{/if}
		<Menu.Item id="second">Second</Menu.Item>
	</Menu.Content>
</Menu.Root>
