<script>
	import { NavigationMenu } from '@human-kit/ui/navigation-menu';

	let { tick = 0 } = $props();
</script>

<NavigationMenu.Root aria-label="Main {tick}">
	<NavigationMenu.List>
		<NavigationMenu.Item>
			<NavigationMenu.Trigger>Components</NavigationMenu.Trigger>
			<NavigationMenu.Content>
				<NavigationMenu.Link href="#menu">Menu {tick}</NavigationMenu.Link>
				<NavigationMenu.Link href="#dialog">Dialog</NavigationMenu.Link>
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item>
			<NavigationMenu.Trigger>Guides</NavigationMenu.Trigger>
			<NavigationMenu.Content>
				<NavigationMenu.Link href="#start">Quick start</NavigationMenu.Link>
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item>
			<NavigationMenu.Link href="#releases">Releases</NavigationMenu.Link>
		</NavigationMenu.Item>
	</NavigationMenu.List>
	<NavigationMenu.Viewport />
</NavigationMenu.Root>
