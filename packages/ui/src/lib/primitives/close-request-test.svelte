<!-- One of each layer that answers a close request, some of them over a dialog. -->
<script lang="ts">
	import { ComboBox } from '../combobox/index.js';
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import type { DrawerModal } from '../drawer/root/types.js';
	import { Mention } from '../mention/index.js';
	import { Menu } from '../menu/index.js';
	import { Popover } from '../popover/index.js';
	import type { PopoverOpenChangeDetails } from '../popover/root/context.js';
	import { Select } from '../select/index.js';

	type Props = {
		open?: boolean;
		nestedOpen?: boolean;
		shouldCloseOnEscape?: boolean;
		/** The owner of the dialog does not send a close down. */
		refuses?: boolean;
		slow?: boolean;
		modal?: DrawerModal;
		onPopoverChange?: (open: boolean, details: PopoverOpenChangeDetails) => void;
	};

	let {
		open = false,
		nestedOpen = false,
		shouldCloseOnEscape = true,
		refuses = false,
		slow = false,
		modal = true,
		onPopoverChange
	}: Props = $props();

	// It follows the prop, and the trigger can write it.
	let dialogOpen = $derived(open);
</script>

<div>
	<Dialog.Root
		open={dialogOpen}
		controlledOpen
		onOpenChange={(next) => {
			if (next || !refuses) dialogOpen = next;
		}}
	>
		<Dialog.Trigger>Open dialog</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Content
				aria-label="First"
				class={slow ? 'panel slow' : 'panel'}
				{shouldCloseOnEscape}
			>
				<p>Text of the dialog</p>

				<Dialog.Root open={nestedOpen}>
					<Dialog.Trigger>Open nested</Dialog.Trigger>
					<Dialog.Portal>
						<Dialog.Content aria-label="Nested" class={slow ? 'panel slow' : 'panel'}>
							<button type="button">Inside nested</button>
						</Dialog.Content>
					</Dialog.Portal>
				</Dialog.Root>

				<Popover.Root onOpenChange={onPopoverChange}>
					<Popover.Trigger>Open popover</Popover.Trigger>
					<Popover.Content aria-label="Popover">
						<button type="button">Inside popover</button>
					</Popover.Content>
				</Popover.Root>

				<Menu.Root>
					<Menu.Trigger>Open menu</Menu.Trigger>
					<Menu.Content aria-label="Menu">
						<Menu.Item>Profile</Menu.Item>
						<Menu.SubmenuRoot>
							<Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
							<Menu.Content aria-label="Submenu">
								<Menu.Item>Archive</Menu.Item>
							</Menu.Content>
						</Menu.SubmenuRoot>
					</Menu.Content>
				</Menu.Root>

				<Select.Root aria-label="Fruit">
					<Select.Trigger><Select.Value placeholder="Pick a fruit" /></Select.Trigger>
					<Select.Popover>
						<Select.List>
							<Select.Item id="apple">Apple</Select.Item>
							<Select.Item id="pear">Pear</Select.Item>
						</Select.List>
					</Select.Popover>
				</Select.Root>

				<ComboBox.Root items={[{ id: 'ar', name: 'Argentina' }]} aria-label="Country">
					<ComboBox.Input aria-label="Country" />
					<ComboBox.Button aria-label="Show countries" />
					<ComboBox.Popover>
						<ComboBox.List>
							<ComboBox.Item id="ar">Argentina</ComboBox.Item>
						</ComboBox.List>
					</ComboBox.Popover>
				</ComboBox.Root>

				<Mention.Root triggers={[{ char: '@', items: [{ id: 'ana', label: 'Ana' }] }]}>
					<Mention.Textarea aria-label="Comment" />
					<Mention.Popup data-testid="suggestions">
						<Mention.List>
							{#snippet children(item: { id: string; label: string })}
								<Mention.Item {item}>{item.label}</Mention.Item>
							{/snippet}
						</Mention.List>
					</Mention.Popup>
				</Mention.Root>

				<div popover data-testid="native">A native popover</div>
				<button
					type="button"
					onclick={(event) =>
						(event.currentTarget.previousElementSibling as HTMLElement).showPopover()}
				>
					Open native popover
				</button>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>

	<Drawer.Root {modal} {shouldCloseOnEscape}>
		<Drawer.Trigger>Open drawer</Drawer.Trigger>
		<Drawer.Portal>
			<Drawer.Content aria-label="Drawer">
				<button type="button">Inside drawer</button>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
</div>

<style>
	:global(.panel.slow[data-exiting]) {
		opacity: 0;
		transition: opacity 400ms;
	}
</style>
