<script lang="ts">
	import { Button } from '../../button/index.js';
	import { Menu } from '../../menu/index.js';
	import { NumberField } from '../../numberfield/index.js';
	import { Popover } from '../../popover/index.js';
	import { Select } from '../../select/index.js';
	import { Toggle } from '../../toggle/index.js';
	import { ToggleGroup } from '../../toggle-group/index.js';
	import { Tooltip } from '../../tooltip/index.js';
	import { Toolbar } from '../index.js';
	import type { ToolbarOrientation } from '../types.js';

	type Props = {
		orientation?: ToolbarOrientation;
		loop?: boolean;
		dir?: 'ltr' | 'rtl';
		disabled?: boolean;
		groupDisabled?: boolean;
		undoDisabled?: boolean;
		undoFocusable?: boolean;
		withExtra?: boolean;
		hideUndo?: boolean;
		query?: string;
		onPress?: (name: string) => void;
	};

	let {
		orientation = 'horizontal',
		loop,
		dir = 'ltr',
		disabled = false,
		groupDisabled = false,
		undoDisabled = false,
		undoFocusable = false,
		withExtra = false,
		hideUndo = false,
		query = $bindable('abc'),
		onPress
	}: Props = $props();

	let font = $state<string | number | null>('sans');
</script>

<button type="button" data-testid="before">Before</button>
<div {dir}>
	<Toolbar.Root {orientation} {loop} {disabled} aria-label="Formatting" data-testid="toolbar">
		<Toolbar.Group aria-label="History" disabled={groupDisabled}>
			<Button.Root
				disabled={undoDisabled}
				focusableWhenDisabled={undoFocusable}
				style={hideUndo ? 'display:none' : undefined}
				onclick={() => onPress?.('undo')}
				data-testid="undo"
			>
				Undo
			</Button.Root>
			{#if withExtra}
				<Button.Root data-testid="extra">Extra</Button.Root>
			{/if}
			<Tooltip.Root>
				<Tooltip.Trigger data-testid="redo" onclick={() => onPress?.('redo')}>Redo</Tooltip.Trigger>
				<Tooltip.Content>Repeat the change</Tooltip.Content>
			</Tooltip.Root>
		</Toolbar.Group>
		<Toolbar.Separator data-testid="separator" />
		<ToggleGroup.Root
			selectionMode="multiple"
			defaultValue={['italic']}
			aria-label="Text style"
			{orientation}
		>
			<ToggleGroup.Item value="bold" data-testid="bold">Bold</ToggleGroup.Item>
			<ToggleGroup.Item value="italic" data-testid="italic">Italic</ToggleGroup.Item>
		</ToggleGroup.Root>
		<Toggle.Root data-testid="code">Code</Toggle.Root>
		<Menu.Root>
			<Menu.Trigger data-testid="menu">More</Menu.Trigger>
			<Menu.Content aria-label="More">
				<Menu.Item id="copy">Copy</Menu.Item>
				<Menu.Item id="paste">Paste</Menu.Item>
			</Menu.Content>
		</Menu.Root>
		<Select.Root aria-label="Font" bind:value={font}>
			<Select.Trigger data-testid="select"><Select.Value /></Select.Trigger>
			<Select.Popover>
				<Select.List>
					<Select.Item id="sans">Sans</Select.Item>
					<Select.Item id="serif">Serif</Select.Item>
				</Select.List>
			</Select.Popover>
		</Select.Root>
		<Popover.Root>
			<Popover.Trigger data-testid="popover">Color</Popover.Trigger>
			<Popover.Content aria-label="Color"><button type="button">Red</button></Popover.Content>
		</Popover.Root>
		<input aria-label="Find" bind:value={query} data-testid="input" />
		<NumberField.Root defaultValue={12}>
			<NumberField.Group>
				<NumberField.Decrement data-testid="decrement">-</NumberField.Decrement>
				<NumberField.Input aria-label="Size" data-testid="number" />
				<NumberField.Increment>+</NumberField.Increment>
			</NumberField.Group>
		</NumberField.Root>
		<a href="#help" data-testid="link">Help</a>
	</Toolbar.Root>
</div>
<button type="button" data-testid="after">After</button>
