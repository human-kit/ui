<script lang="ts" module>
	/** Each control of the library in a field, and the element that gets the name of the field. */
	export const CONTROLS = {
		native: 'input',
		custom: '[data-testid="custom"]',
		Input: 'input',
		TextArea: 'textarea',
		NumberField: 'input',
		SearchField: 'input[type="search"]',
		Select: '[role="combobox"]',
		ComboBox: '[role="combobox"]',
		Autocomplete: 'input',
		Checkbox: '[role="checkbox"]',
		Switch: '[role="switch"]',
		CheckboxGroup: '[data-checkbox-group-root]',
		RadioGroup: '[role="radiogroup"]',
		Slider: 'input[type="range"]',
		PinInput: '[data-pin-input-root]',
		Rating: '[data-rating-root]',
		ColorPicker: '[data-color-picker-root]',
		DatePicker: '[role="group"]',
		DateRangePicker: '[role="group"]',
		TimePicker: '[role="group"]',
		TransferList: '[data-transfer-list]',
		TagsInput: '[data-tags-input-input]'
	} as const;
	export type ControlName = keyof typeof CONTROLS;
</script>

<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Autocomplete } from '../../autocomplete/index.js';
	import { Checkbox } from '../../checkbox/index.js';
	import { CheckboxGroup } from '../../checkbox-group/index.js';
	import { ColorPicker } from '../../color-picker/index.js';
	import { ComboBox } from '../../combobox/index.js';
	import { DatePicker } from '../../datepicker/index.js';
	import { DateRangePicker } from '../../daterangepicker/index.js';
	import Input from '../../input/index.js';
	import { NumberField } from '../../numberfield/index.js';
	import { PinInput } from '../../pin-input/index.js';
	import { RadioGroup } from '../../radio-group/index.js';
	import { Rating } from '../../rating/index.js';
	import { SearchField } from '../../search-field/index.js';
	import { Select } from '../../select/index.js';
	import { Slider } from '../../slider/index.js';
	import { Switch } from '../../switch/index.js';
	import TextArea from '../../textarea/index.js';
	import { TagsInput } from '../../tags-input/index.js';
	import { TimePicker } from '../../timepicker/index.js';
	import { TransferList } from '../../transfer-list/index.js';
	import { Form } from '../../form/index.js';
	import { Field } from '../index.js';

	let {
		control = 'Input',
		inField = true,
		inForm = false,
		...rest
	}: Omit<ComponentProps<typeof Field.Root>, 'children'> & {
		control?: ControlName;
		inField?: boolean;
		inForm?: boolean;
	} = $props();

	type Fruit = { id: string; name: string };
	const fruits: Fruit[] = [
		{ id: 'apple', name: 'Apple' },
		{ id: 'pear', name: 'Pear' }
	];
</script>

{#snippet picker()}
	{#if control === 'native'}
		<Field.Control>{#snippet children(props)}<input {...props} />{/snippet}</Field.Control>
	{:else if control === 'custom'}
		<Field.Control value="">
			{#snippet children({ name, required, disabled, ...props })}
				<div
					role="textbox"
					contenteditable={!disabled}
					aria-required={required}
					data-name={name}
					data-testid="custom"
					tabindex={disabled ? undefined : 0}
					{...props}
				></div>
			{/snippet}
		</Field.Control>
	{:else if control === 'Input'}
		<Input />
	{:else if control === 'TextArea'}
		<TextArea />
	{:else if control === 'NumberField'}
		<NumberField.Root><NumberField.Input /></NumberField.Root>
	{:else if control === 'SearchField'}
		<SearchField.Root><SearchField.Input /></SearchField.Root>
	{:else if control === 'Select'}
		<Select.Root items={fruits}>
			<Select.Trigger><Select.Value placeholder="Choose" /></Select.Trigger>
			<Select.Popover>
				<Select.List>
					{#each fruits as fruit (fruit.id)}<Select.Item id={fruit.id}>
							{fruit.name}
						</Select.Item>{/each}
				</Select.List>
			</Select.Popover>
		</Select.Root>
	{:else if control === 'ComboBox'}
		<ComboBox.Root>
			<ComboBox.Input />
			<ComboBox.Popover>
				<ComboBox.List>
					{#each fruits as fruit (fruit.id)}<ComboBox.Item id={fruit.id}>
							{fruit.name}
						</ComboBox.Item>{/each}
				</ComboBox.List>
			</ComboBox.Popover>
		</ComboBox.Root>
	{:else if control === 'Autocomplete'}
		<Autocomplete.Root aria-label="Fruits">
			<Autocomplete.Input />
			<Autocomplete.List>
				{#each fruits as fruit (fruit.id)}<Autocomplete.Item id={fruit.id}>
						{fruit.name}
					</Autocomplete.Item>{/each}
			</Autocomplete.List>
		</Autocomplete.Root>
	{:else if control === 'Checkbox'}
		<Checkbox.Root style="width:20px;height:20px;display:block" />
	{:else if control === 'Switch'}
		<Switch.Root style="width:30px;height:20px;display:block"><Switch.Thumb /></Switch.Root>
	{:else if control === 'CheckboxGroup'}
		<CheckboxGroup.Root>
			{#each fruits as fruit (fruit.id)}
				<CheckboxGroup.Item
					value={fruit.id}
					aria-label={fruit.name}
					style="width:20px;height:20px;display:inline-block"
				/>
			{/each}
		</CheckboxGroup.Root>
	{:else if control === 'RadioGroup'}
		<RadioGroup.Root>
			{#each fruits as fruit (fruit.id)}
				<RadioGroup.Item
					value={fruit.id}
					aria-label={fruit.name}
					style="width:20px;height:20px;display:inline-block"
				/>
			{/each}
		</RadioGroup.Root>
	{:else if control === 'Slider'}
		<Slider.Root defaultValue={[20]}>
			<Slider.Track><Slider.Thumb /></Slider.Track>
		</Slider.Root>
	{:else if control === 'PinInput'}
		<PinInput.Root length={4}>
			{#each { length: 4 } as _, index (index)}<PinInput.Cell />{/each}
		</PinInput.Root>
	{:else if control === 'Rating'}
		<Rating.Root count={3}>
			{#each { length: 3 } as _, index (index)}<Rating.Item
					style="width:20px;height:20px;display:inline-block"
				/>{/each}
		</Rating.Root>
	{:else if control === 'ColorPicker'}
		<ColorPicker.Root><ColorPicker.HexField /></ColorPicker.Root>
	{:else if control === 'DatePicker'}
		<DatePicker.Root>
			<DatePicker.Input>
				{#snippet children(segment)}<DatePicker.Segment {segment} />{/snippet}
			</DatePicker.Input>
		</DatePicker.Root>
	{:else if control === 'DateRangePicker'}
		<DateRangePicker.Root>
			{#each ['start', 'end'] as const as part (part)}
				<DateRangePicker.Input {part} aria-label={part === 'start' ? 'Start' : 'End'}>
					{#snippet children(segment)}<DateRangePicker.Segment {part} {segment} />{/snippet}
				</DateRangePicker.Input>
			{/each}
		</DateRangePicker.Root>
	{:else if control === 'TimePicker'}
		<TimePicker.Root>
			<TimePicker.Input>
				{#snippet children(segment)}<TimePicker.Segment {segment} />{/snippet}
			</TimePicker.Input>
		</TimePicker.Root>
	{:else if control === 'TagsInput'}
		<TagsInput.Root>
			<TagsInput.Tags>
				{#snippet children({ item })}<TagsInput.Tag>{item.label}</TagsInput.Tag>{/snippet}
			</TagsInput.Tags>
			<TagsInput.Input />
		</TagsInput.Root>
	{:else if control === 'TransferList'}
		<TransferList.Root items={fruits}>
			<TransferList.Source label="Available">
				{#snippet children(item: Fruit)}<TransferList.Item {item}>
						{item.name}
					</TransferList.Item>{/snippet}
			</TransferList.Source>
			<TransferList.MoveAll to="target">Move all</TransferList.MoveAll>
			<TransferList.Target label="Selected">
				{#snippet children(item: Fruit)}<TransferList.Item {item}>
						{item.name}
					</TransferList.Item>{/snippet}
			</TransferList.Target>
		</TransferList.Root>
	{/if}
{/snippet}

{#snippet field()}
	<Field.Root id="control" name="value" {...rest} data-testid="field">
		<Field.Label data-testid="label">Fruit</Field.Label>
		{@render picker()}
		<Field.Description data-testid="description">Choose one</Field.Description>
		<Field.Error data-testid="error" />
	</Field.Root>
{/snippet}

{#if inForm}
	<Form.Root data-testid="form" onSubmit={() => {}}>
		{@render field()}
		<button>Save</button>
		<button type="reset">Reset</button>
	</Form.Root>
{:else if inField}
	{@render field()}
{:else}
	{@render picker()}
{/if}
