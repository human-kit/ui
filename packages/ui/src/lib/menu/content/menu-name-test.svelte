<script lang="ts">
	import { Menu, type MenuContentProps } from '../index.js';

	type Props = Pick<MenuContentProps, 'aria-label' | 'aria-labelledby'> & {
		triggerId?: string;
		surface?: boolean;
	};

	let { triggerId, surface = false, ...names }: Props = $props();
</script>

<h2 id="menu-heading">Heading</h2>
<Menu.Root>
	{#if surface}
		<Menu.ContextTrigger>A long text that is not a name</Menu.ContextTrigger>
	{:else}
		<Menu.Trigger id={triggerId}>Actions</Menu.Trigger>
	{/if}
	<Menu.Content {...names}>
		<Menu.Item>Edit</Menu.Item>
		<Menu.SubmenuRoot>
			<Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
			<Menu.Content><Menu.Item>Email</Menu.Item></Menu.Content>
		</Menu.SubmenuRoot>
	</Menu.Content>
</Menu.Root>
