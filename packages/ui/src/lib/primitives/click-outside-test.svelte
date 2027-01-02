<script lang="ts">
	import { Menu } from '../menu/index.js';
	import { Popover } from '../popover/index.js';
	import { Select } from '../select/index.js';
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import ComboBox from '../combobox/index.js';
	import type { DrawerModal } from '../drawer/root/types.js';

	type Props = {
		kind: 'menu' | 'context-menu' | 'popover' | 'select' | 'dialog' | 'drawer' | 'combobox';
		nonModal?: boolean;
		modal?: DrawerModal;
		withSubmenu?: boolean;
		onAction?: (value: string) => void;
		onUnderneathClick?: (event: MouseEvent) => void;
		onSurfaceClick?: (event: MouseEvent) => void;
		onOpenChange?: (open: boolean) => void;
	};

	let {
		kind,
		nonModal = false,
		modal = true,
		withSubmenu = false,
		onAction,
		onUnderneathClick,
		onSurfaceClick,
		onOpenChange
	}: Props = $props();

	const report = (open: boolean) => onOpenChange?.(open);
</script>

<!-- What the page has under the overlay: a button and a link, away from the trigger. -->
<button
	type="button"
	data-testid="underneath"
	onclick={onUnderneathClick}
	style="position: fixed; right: 8px; bottom: 8px; width: 120px; height: 40px;"
>
	Underneath
</button>
<a
	href="#underneath-link"
	data-testid="underneath-link"
	onclick={onUnderneathClick}
	style="position: fixed; right: 8px; bottom: 64px; width: 120px; height: 40px;"
>
	Card link
</a>

{#if kind === 'menu'}
	<Menu.Root onOpenChange={report}>
		<Menu.Trigger data-testid="trigger">Open</Menu.Trigger>
		<Menu.Content>
			<Menu.Item value="edit" onAction={() => onAction?.('edit')}>Edit</Menu.Item>
			{#if withSubmenu}
				<Menu.SubmenuRoot>
					<Menu.SubmenuTrigger value="more">More actions</Menu.SubmenuTrigger>
					<Menu.Content>
						<Menu.Item value="archive" onAction={() => onAction?.('archive')}>Archive</Menu.Item>
					</Menu.Content>
				</Menu.SubmenuRoot>
			{/if}
		</Menu.Content>
	</Menu.Root>
{:else if kind === 'context-menu'}
	<Menu.Root onOpenChange={report}>
		<Menu.ContextTrigger style="width: 200px; height: 120px; margin: 24px;">
			<button type="button" data-testid="surface-button" onclick={onSurfaceClick}>
				On the surface
			</button>
		</Menu.ContextTrigger>
		<Menu.Content>
			<Menu.Item value="edit">Edit</Menu.Item>
		</Menu.Content>
	</Menu.Root>
{:else if kind === 'popover'}
	<Popover.Root onOpenChange={report}>
		<Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
		<Popover.Content {nonModal}>
			<p>Popover content</p>
		</Popover.Content>
	</Popover.Root>
{:else if kind === 'select'}
	<Select.Root aria-label="Fruit" onOpenChange={report}>
		<Select.Trigger data-testid="trigger">Open</Select.Trigger>
		<Select.Popover>
			<Select.List>
				<Select.Item id="apple">Apple</Select.Item>
				<Select.Item id="pear">Pear</Select.Item>
			</Select.List>
		</Select.Popover>
	</Select.Root>
{:else if kind === 'dialog'}
	<Dialog.Root onOpenChange={report}>
		<Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay data-testid="overlay" />
			<Dialog.Content>
				<Dialog.Title>Dialog</Dialog.Title>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if kind === 'combobox'}
	<ComboBox.Root aria-label="Fruit">
		<ComboBox.Input />
		<ComboBox.Button data-testid="trigger">Open</ComboBox.Button>
		<ComboBox.Popover>
			<ComboBox.List>
				<ComboBox.Item id="apple" textValue="Apple">Apple</ComboBox.Item>
				<ComboBox.Item id="pear" textValue="Pear">Pear</ComboBox.Item>
			</ComboBox.List>
		</ComboBox.Popover>
	</ComboBox.Root>
{:else if kind === 'drawer'}
	<Drawer.Root {modal} side="left" onOpenChange={report}>
		<Drawer.Trigger data-testid="trigger">Open</Drawer.Trigger>
		<Drawer.Portal>
			<Drawer.Content data-testid="drawer-content" style="width: 200px; background: white;">
				<Drawer.Title>Drawer</Drawer.Title>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
{/if}
