<script lang="ts" module>
	export type FrameSurface = 'menu' | 'popover' | 'navigation menu' | 'select';
</script>

<script lang="ts">
	import { Menu } from '../menu/index.js';
	import { NavigationMenu } from '../navigation-menu/index.js';
	import { Popover } from '../popover/index.js';
	import { Select } from '../select/index.js';

	type Props = { surface: FrameSurface; frameInside?: boolean };

	let { surface, frameInside = false }: Props = $props();
	const html = '<button>In the frame</button>';
</script>

{#snippet frame()}
	<iframe title="Frame" srcdoc={html} style="width:200px;height:80px;border:0"></iframe>
{/snippet}

{#if surface === 'menu'}
	<Menu.Root>
		<Menu.Trigger>Open</Menu.Trigger>
		<Menu.Content>
			<Menu.Item>Item</Menu.Item>
			{#if frameInside}{@render frame()}{/if}
		</Menu.Content>
	</Menu.Root>
{:else if surface === 'popover'}
	<Popover.Root>
		<Popover.Trigger>Open</Popover.Trigger>
		<Popover.Content nonModal aria-label="Panel">
			<button type="button">Item</button>
			{#if frameInside}{@render frame()}{/if}
		</Popover.Content>
	</Popover.Root>
{:else if surface === 'select'}
	<Select.Root>
		<Select.Trigger>Open</Select.Trigger>
		<Select.Popover>
			<Select.List><Select.Item id="item">Item</Select.Item></Select.List>
		</Select.Popover>
	</Select.Root>
{:else}
	<NavigationMenu.Root>
		<NavigationMenu.List>
			<NavigationMenu.Item>
				<NavigationMenu.Trigger>Open</NavigationMenu.Trigger>
				<NavigationMenu.Content>
					<NavigationMenu.Link href="#item">Item</NavigationMenu.Link>
					{#if frameInside}{@render frame()}{/if}
				</NavigationMenu.Content>
			</NavigationMenu.Item>
		</NavigationMenu.List>
	</NavigationMenu.Root>
{/if}

{#if !frameInside}
	<div style="position:fixed;right:0;bottom:0">{@render frame()}</div>
{/if}
