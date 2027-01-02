<script lang="ts" module>
	export type Overlay = 'menu' | 'popover' | 'non-modal popover' | 'dialog' | 'select';
</script>

<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import { Menu } from '../../menu/index.js';
	import { Popover } from '../../popover/index.js';
	import { Select } from '../../select/index.js';
	import { NavigationMenu } from '../index.js';

	// A panel with a control that opens an overlay, which is at the end of the page.
	type Props = { overlay: Overlay; viewport?: boolean };

	let { overlay, viewport = false }: Props = $props();

	const surface = 'background:#fff;color:#111;padding:8px';
</script>

<div style="padding:40px 16px">
	<NavigationMenu.Root aria-label="Main" delay={0} closeDelay={50}>
		<NavigationMenu.List style="margin:0;padding:0;list-style:none">
			<NavigationMenu.Item value="products">
				<NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
				<NavigationMenu.Content style="{surface};width:200px;height:120px">
					<NavigationMenu.Link href="#phones">Phones</NavigationMenu.Link>
					{#if overlay === 'menu'}
						<Menu.Root>
							<Menu.Trigger>Open</Menu.Trigger>
							<Menu.Content style={surface} aria-label="Overlay">
								<Menu.Item>Save</Menu.Item>
							</Menu.Content>
						</Menu.Root>
					{:else if overlay === 'dialog'}
						<Dialog.Root>
							<Dialog.Trigger>Open</Dialog.Trigger>
							<Dialog.Portal>
								<Dialog.Content style={surface} aria-label="Overlay">
									<button type="button">Save</button>
								</Dialog.Content>
							</Dialog.Portal>
						</Dialog.Root>
					{:else if overlay === 'select'}
						<Select.Root>
							<Select.Trigger>Open</Select.Trigger>
							<Select.Popover style={surface} aria-label="Overlay">
								<Select.List>
									<Select.Item id="save">Save</Select.Item>
								</Select.List>
							</Select.Popover>
						</Select.Root>
					{:else}
						<Popover.Root>
							<Popover.Trigger>Open</Popover.Trigger>
							<Popover.Content
								style={surface}
								aria-label="Overlay"
								nonModal={overlay === 'non-modal popover'}
							>
								<button type="button">Save</button>
							</Popover.Content>
						</Popover.Root>
					{/if}
				</NavigationMenu.Content>
			</NavigationMenu.Item>
		</NavigationMenu.List>
		{#if viewport}<NavigationMenu.Viewport />{/if}
	</NavigationMenu.Root>
	<button type="button" style="margin-top:240px">Page</button>
</div>
