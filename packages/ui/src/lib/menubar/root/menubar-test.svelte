<script lang="ts">
	import {
		Menubar,
		type MenubarChangeDetails,
		type MenubarOrientation,
		type MenubarValue
	} from '../index.js';
	import type { MenuOpenChangeDetails } from '../../menu/index.js';

	type Props = {
		value?: MenubarValue | null;
		defaultValue?: MenubarValue | null;
		orientation?: MenubarOrientation;
		loop?: boolean;
		disabled?: boolean;
		editDisabled?: boolean;
		/** Shows the menu in the first position, after the others mounted. */
		withLogo?: boolean;
		dir?: 'ltr' | 'rtl';
		onChange?: (value: MenubarValue | null, details: MenubarChangeDetails) => void;
		onFileOpenChange?: (open: boolean, details: MenuOpenChangeDetails) => void;
		onAction?: (value: string) => void;
		onTriggerEvent?: (type: string) => void;
	};

	let {
		value = $bindable(),
		defaultValue,
		orientation,
		loop,
		disabled,
		editDisabled = false,
		withLogo = false,
		dir,
		onChange,
		onFileOpenChange,
		onAction,
		onTriggerEvent
	}: Props = $props();

	let wrap = $state(false);
	let zoom = $state('100');
</script>

<div {dir} style="padding: 40px 16px; min-height: 400px;">
	<Menubar.Root
		bind:value
		{defaultValue}
		{orientation}
		{loop}
		{disabled}
		{onChange}
		aria-label="Application"
		style={orientation === 'vertical' ? 'display:flex;flex-direction:column;width:90px' : undefined}
	>
		{#if withLogo}
			<Menubar.Menu value="logo">
				<Menubar.Trigger>Logo</Menubar.Trigger>
				<Menubar.Content><Menubar.Item>About</Menubar.Item></Menubar.Content>
			</Menubar.Menu>
		{/if}
		<Menubar.Menu value="file" onOpenChange={onFileOpenChange}>
			<Menubar.Trigger
				onclick={() => onTriggerEvent?.('click')}
				onkeydown={() => onTriggerEvent?.('keydown')}
				onfocusin={() => onTriggerEvent?.('focusin')}
				onpointerenter={() => onTriggerEvent?.('pointerenter')}
			>
				File
			</Menubar.Trigger>
			<Menubar.Content>
				<Menubar.Item onAction={() => onAction?.('new')}>New</Menubar.Item>
				<Menubar.SubmenuRoot>
					<Menubar.SubmenuTrigger value={7}>Share</Menubar.SubmenuTrigger>
					<Menubar.Content>
						<Menubar.Item onAction={() => onAction?.('email')}>Email</Menubar.Item>
						<Menubar.Item>Link</Menubar.Item>
					</Menubar.Content>
				</Menubar.SubmenuRoot>
				<Menubar.Separator />
				<Menubar.Item>Quit</Menubar.Item>
			</Menubar.Content>
		</Menubar.Menu>
		<Menubar.Menu value="edit" disabled={editDisabled}>
			<Menubar.Trigger>Edit</Menubar.Trigger>
			<Menubar.Content>
				<Menubar.Item>Undo</Menubar.Item>
				<Menubar.Item><input aria-label="Find" value="text" /></Menubar.Item>
			</Menubar.Content>
		</Menubar.Menu>
		<Menubar.Menu value="view">
			<Menubar.Trigger textValue="Zoom">View</Menubar.Trigger>
			<Menubar.Content>
				<Menubar.CheckboxItem bind:checked={wrap}>
					<Menubar.ItemIndicator />
					Wrap
				</Menubar.CheckboxItem>
				<Menubar.RadioGroup bind:value={zoom}>
					<Menubar.GroupLabel>Zoom</Menubar.GroupLabel>
					<Menubar.RadioItem value="100">100%</Menubar.RadioItem>
					<Menubar.RadioItem value="200">200%</Menubar.RadioItem>
				</Menubar.RadioGroup>
			</Menubar.Content>
		</Menubar.Menu>
	</Menubar.Root>
	<button type="button">After</button>
</div>
