<script lang="ts" module>
	/** The controls of the harness. Each one has an inner part, or an event of its own. */
	export const CONTROLS = [
		'NumberField',
		'SearchField',
		'Select',
		'ComboBox',
		'ComboBox that opens on focus',
		'Slider',
		'ColorPicker',
		'ToggleGroup',
		'Toggle',
		'Checkbox',
		'Switch',
		'RadioGroup',
		'Rating',
		'PinInput',
		'DatePicker',
		'Menu',
		'Popover',
		'native select',
		'native text input',
		'native search input',
		'native number input',
		'native range input',
		'native date input',
		'native checkbox',
		'native radio',
		'native textarea',
		'native link',
		'own button',
		'own element'
	] as const;

	export type Control = (typeof CONTROLS)[number];

	// Each event that a consumer can use to run an action.
	const ACTIONS =
		'click dblclick auxclick contextmenu pointerdown pointerup mousedown mouseup touchstart touchend wheel keydown keyup'.split(
			' '
		);
</script>

<script lang="ts">
	import { Button } from '../../button/index.js';
	import { Checkbox } from '../../checkbox/index.js';
	import { ColorPicker } from '../../color-picker/index.js';
	import { ComboBox } from '../../combobox/index.js';
	import { DatePicker } from '../../datepicker/index.js';
	import { Menu } from '../../menu/index.js';
	import { NumberField } from '../../numberfield/index.js';
	import { PinInput } from '../../pin-input/index.js';
	import { Popover } from '../../popover/index.js';
	import { RadioGroup } from '../../radio-group/index.js';
	import { Rating } from '../../rating/index.js';
	import { SearchField } from '../../search-field/index.js';
	import { Select } from '../../select/index.js';
	import { Slider } from '../../slider/index.js';
	import { Switch } from '../../switch/index.js';
	import { Toggle } from '../../toggle/index.js';
	import { ToggleGroup } from '../../toggle-group/index.js';
	import { Toolbar } from '../index.js';

	type Props = {
		control: Control;
		disabled?: boolean;
		groupDisabled?: boolean;
		/** Gets the name of each change and of each action. */
		log?: (name: string) => void;
		onOuterKeyDown?: (event: KeyboardEvent) => void;
		/** The value of a number field at its limit has a stepper that is disabled by itself. */
		max?: number;
		readonly?: boolean;
	};

	let {
		control,
		disabled = false,
		groupDisabled = false,
		log,
		onOuterKeyDown,
		max,
		readonly = false
	}: Props = $props();

	const change = () => log?.('change');
	const open = (isOpen: boolean) => isOpen && log?.('open');

	/** The listeners of a consumer, on the element itself. */
	function actions(node: HTMLElement) {
		const run = (event: Event) => log?.(event.type);
		for (const type of ACTIONS) node.addEventListener(type, run, { passive: true });
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div onkeydown={onOuterKeyDown} style="padding: 20px">
	<Toolbar.Root {disabled} aria-label="Tools" data-testid="toolbar">
		<Toolbar.Group aria-label="Control" disabled={groupDisabled} data-testid="control">
			{#if control === 'NumberField'}
				<NumberField.Root defaultValue={12} {max} {readonly} allowWheelScrub onChange={change}>
					<NumberField.ScrubArea data-testid="scrub">Size</NumberField.ScrubArea>
					<NumberField.Group>
						<NumberField.Decrement data-testid="decrement">-</NumberField.Decrement>
						<NumberField.Input aria-label="Size" data-testid="number" />
						<NumberField.Increment data-testid="increment">+</NumberField.Increment>
					</NumberField.Group>
				</NumberField.Root>
			{:else if control === 'SearchField'}
				<SearchField.Root defaultValue="abc" onChange={change} onClear={() => log?.('clear')}>
					<SearchField.Input aria-label="Find" data-testid="search" />
					<SearchField.Clear data-testid="clear" />
				</SearchField.Root>
			{:else if control === 'Select'}
				<Select.Root aria-label="Font" defaultValue="sans" onChange={change} onOpenChange={open}>
					<Select.Trigger><Select.Value /></Select.Trigger>
					<Select.Popover>
						<Select.List>
							<Select.Item id="sans">Sans</Select.Item>
							<Select.Item id="serif">Serif</Select.Item>
						</Select.List>
					</Select.Popover>
				</Select.Root>
			{:else if control === 'ComboBox' || control === 'ComboBox that opens on focus'}
				<ComboBox.Root
					selectionMode="multiple"
					defaultValue={['ar', 'br']}
					trigger={control === 'ComboBox' ? 'press' : 'focus'}
					onChange={change}
					onOpenChange={open}
				>
					<ComboBox.Tags>
						{#snippet children({ item })}
							<ComboBox.Tag>
								{item.label}
								<ComboBox.TagRemove aria-label="Remove" />
							</ComboBox.Tag>
						{/snippet}
					</ComboBox.Tags>
					<ComboBox.Input aria-label="Country" data-testid="combobox" />
					<ComboBox.Clear />
					<ComboBox.Trigger />
					<ComboBox.Popover>
						<ComboBox.List>
							<ComboBox.Item id="ar">Argentina</ComboBox.Item>
							<ComboBox.Item id="br">Brazil</ComboBox.Item>
						</ComboBox.List>
					</ComboBox.Popover>
				</ComboBox.Root>
			{:else if control === 'Slider'}
				<Slider.Root defaultValue={30} onChange={change} style="width: 200px">
					<Slider.Label>Volume</Slider.Label>
					<Slider.Track data-testid="track" style="position: relative; height: 20px">
						<Slider.Fill />
						<Slider.Thumb style="width: 16px; height: 16px" />
					</Slider.Track>
				</Slider.Root>
			{:else if control === 'ColorPicker'}
				<ColorPicker.Root defaultValue="#884422" onChange={change} aria-label="Color">
					<ColorPicker.Area style="width: 200px; height: 60px">
						<ColorPicker.AreaThumb style="width: 10px; height: 10px" />
					</ColorPicker.Area>
					<ColorPicker.Slider channel="hue" style="width: 180px; height: 12px">
						<ColorPicker.SliderThumb style="width: 10px; height: 10px" />
					</ColorPicker.Slider>
					<ColorPicker.HexField />
					<ColorPicker.ChannelField channel="red" />
					<ColorPicker.SwatchList>
						<ColorPicker.Swatch color="#00ff00" style="width: 16px; height: 16px" />
						<ColorPicker.Swatch color="#0000ff" style="width: 16px; height: 16px" />
					</ColorPicker.SwatchList>
				</ColorPicker.Root>
			{:else if control === 'ToggleGroup'}
				<ToggleGroup.Root selectionMode="multiple" aria-label="Style" onChange={change}>
					<ToggleGroup.Item value="bold">Bold</ToggleGroup.Item>
					<ToggleGroup.Item value="italic">Italic</ToggleGroup.Item>
				</ToggleGroup.Root>
			{:else if control === 'Toggle'}
				<Toggle.Root onChange={change}>Code</Toggle.Root>
			{:else if control === 'Checkbox'}
				<Checkbox.Root
					aria-label="Wrap"
					onCheckedChange={change}
					style="display: inline-block; width: 20px; height: 20px"
				>
					<Checkbox.Indicator>x</Checkbox.Indicator>
				</Checkbox.Root>
			{:else if control === 'Switch'}
				<Switch.Root
					aria-label="Wrap"
					onCheckedChange={change}
					style="display: inline-block; width: 40px; height: 20px"
				>
					<Switch.Thumb />
				</Switch.Root>
			{:else if control === 'RadioGroup'}
				<RadioGroup.Root defaultValue="left" aria-label="Align" onChange={change}>
					<RadioGroup.Item value="left">Left</RadioGroup.Item>
					<RadioGroup.Item value="right">Right</RadioGroup.Item>
				</RadioGroup.Root>
			{:else if control === 'Rating'}
				<Rating.Root count={5} defaultValue={2} aria-label="Quality" onChange={change}>
					{#each { length: 5 } as _, index (index)}
						<Rating.Item style="display: inline-block; width: 20px; height: 20px" />
					{/each}
				</Rating.Root>
			{:else if control === 'PinInput'}
				<PinInput.Root length={3} defaultValue="12" aria-label="Code" onChange={change}>
					<PinInput.Cell /><PinInput.Cell /><PinInput.Cell />
				</PinInput.Root>
			{:else if control === 'DatePicker'}
				<DatePicker.Root onChange={change}>
					<DatePicker.Input aria-label="Date">
						{#snippet children(segment)}
							<DatePicker.Segment {segment} />
						{/snippet}
					</DatePicker.Input>
					<DatePicker.Trigger />
					<DatePicker.Popover>
						<DatePicker.Calendar>
							<DatePicker.Grid><DatePicker.GridHeader /><DatePicker.GridBody /></DatePicker.Grid>
						</DatePicker.Calendar>
					</DatePicker.Popover>
				</DatePicker.Root>
			{:else if control === 'Menu'}
				<Menu.Root onOpenChange={open}>
					<Menu.Trigger>More</Menu.Trigger>
					<Menu.Content aria-label="More"><Menu.Item id="copy">Copy</Menu.Item></Menu.Content>
				</Menu.Root>
			{:else if control === 'Popover'}
				<Popover.Root onOpenChange={open}>
					<Popover.Trigger>Color</Popover.Trigger>
					<Popover.Content aria-label="Color"><button type="button">Red</button></Popover.Content>
				</Popover.Root>
			{:else if control === 'native select'}
				<select aria-label="Zoom" onchange={change} {@attach actions}>
					<option>50%</option><option>100%</option>
				</select>
			{:else if control === 'native textarea'}
				<textarea aria-label="Note" oninput={change} {@attach actions}>abc</textarea>
			{:else if control === 'native link'}
				<a href="#help" {@attach actions}>Help</a>
			{:else if control === 'native radio'}
				<input type="radio" name="side" aria-label="A" oninput={change} {@attach actions} />
				<input type="radio" name="side" aria-label="B" oninput={change} {@attach actions} />
			{:else if control === 'native checkbox'}
				<label>Wrap <input type="checkbox" oninput={change} {@attach actions} /></label>
			{:else if control === 'native date input'}
				<input type="date" value="2026-12-24" aria-label="D" oninput={change} {@attach actions} />
			{:else if control === 'native number input' || control === 'native range input'}
				<input
					type={control === 'native number input' ? 'number' : 'range'}
					value="5"
					aria-label="Amount"
					oninput={change}
					{@attach actions}
				/>
			{:else if control === 'native text input' || control === 'native search input'}
				<input
					type={control === 'native text input' ? 'text' : 'search'}
					value="abc"
					aria-label="Text"
					data-testid="text"
					oninput={change}
					{@attach actions}
				/>
			{:else if control === 'own button'}
				<button type="button" data-testid="own" {@attach actions}><span>Run</span></button>
				<Button.Root onclick={change}>Save</Button.Root>
			{:else}
				<div tabindex="-1" {@attach actions}>Run</div>
			{/if}
		</Toolbar.Group>
	</Toolbar.Root>
</div>
