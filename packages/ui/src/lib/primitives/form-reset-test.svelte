<script lang="ts" module>
	import type { CONTROLS } from '../test-utils/form-controls.js';

	export type ControlName = (typeof CONTROLS)[number];
	/** How the control gets its first value. */
	export type Style = 'default' | 'bind';
</script>

<script lang="ts">
	import { Autocomplete } from '../autocomplete/index.js';
	import { Checkbox } from '../checkbox/index.js';
	import { CheckboxGroup } from '../checkbox-group/index.js';
	import { ColorPicker } from '../color-picker/index.js';
	import { ComboBox } from '../combobox/index.js';
	import { Command } from '../command/index.js';
	import { DatePicker } from '../datepicker/index.js';
	import { DateRangePicker } from '../daterangepicker/index.js';
	import { Field } from '../field/index.js';
	import { Form } from '../form/index.js';
	import Input from '../input/index.js';
	import { Mention } from '../mention/index.js';
	import { NumberField } from '../numberfield/index.js';
	import { PinInput } from '../pin-input/index.js';
	import { RadioGroup } from '../radio-group/index.js';
	import { Rating } from '../rating/index.js';
	import { SearchField } from '../search-field/index.js';
	import { Select } from '../select/index.js';
	import { Slider } from '../slider/index.js';
	import { Switch } from '../switch/index.js';
	import { TagsInput } from '../tags-input/index.js';
	import TextArea from '../textarea/index.js';
	import { TimePicker } from '../timepicker/index.js';
	import { TransferList } from '../transfer-list/index.js';

	type Fruit = { id: string; name: string };
	// The test and the server give the props as JSON, thus the first value comes as any value.
	/* eslint-disable @typescript-eslint/no-explicit-any */
	type Props = {
		control: ControlName;
		style: Style;
		first?: any;
		disabled?: boolean;
		/** More props for a control with its first value in `defaultValue`. */
		more?: Record<string, unknown>;
		/** Puts the control after the form, for the ones that take a `form` prop. */
		outside?: boolean;
		/** Puts the control in a `Field` of a `Form`, and it takes its name from there. */
		inField?: boolean;
		errors?: Record<string, string>;
		onreset?: (event: Event, set: (value: any) => void) => void;
	};
	let {
		control,
		style,
		first,
		disabled = false,
		more,
		outside,
		inField = false,
		errors,
		onreset
	}: Props = $props();

	const fruits: Fruit[] = [
		{ id: 'apple', name: 'Apple' },
		{ id: 'pear', name: 'Pear' }
	];

	// svelte-ignore state_referenced_locally
	let value = $state<any>(first);
	// svelte-ignore state_referenced_locally
	const bound = style === 'bind';
	const name = $derived(inField ? undefined : 'value');
	const reset = (event: Event) => onreset?.(event, (next) => (value = next));
	const box = 'width:20px;height:20px;display:inline-block';
	const uncontrolled = $derived({ defaultValue: first, disabled, ...more });
</script>

{#snippet items(Item: any)}
	{#each fruits as fruit (fruit.id)}<Item id={fruit.id}>{fruit.name}</Item>{/each}
{/snippet}

{#snippet dates(Part: any)}
	{#snippet part(segment: any)}<Part.Segment {segment} />{/snippet}
	<Part.Input {name} children={part} />
{/snippet}

{#snippet range()}
	{#each ['start', 'end'] as const as part (part)}
		<DateRangePicker.Input {part} name={inField ? undefined : part} aria-label={part}>
			{#snippet children(segment)}<DateRangePicker.Segment {part} {segment} />{/snippet}
		</DateRangePicker.Input>
	{/each}
{/snippet}

{#snippet number()}<NumberField.Input aria-label="Number" />{/snippet}
{#snippet search()}<SearchField.Input aria-label="Search" />{/snippet}
{#snippet command()}<Command.Input name="value" aria-label="Search" />{/snippet}
{#snippet select()}
	<Select.Trigger aria-label="Fruit"><Select.Value placeholder="Choose" /></Select.Trigger>
	<Select.Popover><Select.List>{@render items(Select.Item)}</Select.List></Select.Popover>
{/snippet}
{#snippet combobox()}
	<ComboBox.Input {name} aria-label="Fruit" />
	<ComboBox.Tags>
		{#snippet children({ item })}<ComboBox.Tag>{item.label}</ComboBox.Tag>{/snippet}
	</ComboBox.Tags>
	<ComboBox.Popover><ComboBox.List>{@render items(ComboBox.Item)}</ComboBox.List></ComboBox.Popover>
{/snippet}
{#snippet checkboxes()}
	{#each fruits as fruit (fruit.id)}
		<CheckboxGroup.Item value={fruit.id} aria-label={fruit.name} style={box} />
	{/each}
{/snippet}
{#snippet radios()}
	{#each fruits as fruit (fruit.id)}
		<RadioGroup.Item value={fruit.id} aria-label={fruit.name} style={box} />
	{/each}
{/snippet}
{#snippet slider()}
	<Slider.Track style="display:block;width:200px;height:20px;position:relative">
		{#each control === 'SliderRange' ? [0, 1] : [0] as index (index)}
			<Slider.Thumb {index} aria-label="Thumb" />
		{/each}
	</Slider.Track>
{/snippet}
{#snippet cells()}{#each { length: 4 } as _, index (index)}<PinInput.Cell />{/each}{/snippet}
{#snippet stars()}
	{#each { length: 3 } as _, index (index)}<Rating.Item style={box} />{/each}
{/snippet}
{#snippet tags()}
	<TagsInput.Control>
		<TagsInput.Tags>
			{#snippet children({ item })}<TagsInput.Tag>{item.label}</TagsInput.Tag>{/snippet}
		</TagsInput.Tags>
		<TagsInput.Input aria-label="Tags" />
	</TagsInput.Control>
{/snippet}
{#snippet hex()}<ColorPicker.HexField />{/snippet}
{#snippet lists()}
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
{/snippet}

{#snippet field()}
	<div data-testid="control">
		{#if control === 'Input'}
			{#if bound}<Input {name} aria-label="Text" bind:value {disabled} />
			{:else}<Input {name} aria-label="Text" {...uncontrolled} />{/if}
		{:else if control === 'TextArea'}
			{#if bound}<TextArea {name} aria-label="Text" bind:value {disabled} />
			{:else}<TextArea {name} aria-label="Text" {...uncontrolled} />{/if}
		{:else if control === 'NumberField'}
			{#if bound}<NumberField.Root {name} bind:value {disabled} children={number} />
			{:else}<NumberField.Root {name} {...uncontrolled} children={number} />{/if}
		{:else if control === 'SearchField'}
			{#if bound}<SearchField.Root {name} bind:value {disabled} children={search} />
			{:else}<SearchField.Root {name} {...uncontrolled} children={search} />{/if}
		{:else if control === 'Select' || control === 'SelectMultiple'}
			{@const selectionMode = control === 'Select' ? 'single' : 'multiple'}
			{#if bound}
				<Select.Root
					{name}
					items={fruits}
					{selectionMode}
					bind:value
					{disabled}
					children={select}
				/>
			{:else}
				<Select.Root {name} items={fruits} {selectionMode} {...uncontrolled} children={select} />
			{/if}
		{:else if control === 'ComboBox' || control === 'ComboBoxMultiple'}
			{@const selectionMode = control === 'ComboBox' ? 'single' : 'multiple'}
			{#if bound}
				<ComboBox.Root items={fruits} {selectionMode} bind:value {disabled} children={combobox} />
			{:else}
				<ComboBox.Root items={fruits} {selectionMode} {...uncontrolled} children={combobox} />
			{/if}
		{:else if control === 'Autocomplete'}
			{#if bound}
				<Autocomplete.Root bind:inputValue={value.text} {disabled}>
					<Autocomplete.Input {name} aria-label="Fruit" />
					<Autocomplete.List
						selectionMode="single"
						value={value.keys}
						onChange={(keys) => (value.keys = [...keys])}
					>
						{@render items(Autocomplete.Item)}
					</Autocomplete.List>
				</Autocomplete.Root>
			{:else}
				<Autocomplete.Root defaultInputValue={first?.text} {disabled} {...more}>
					<Autocomplete.Input {name} aria-label="Fruit" />
					<Autocomplete.List selectionMode="single" defaultValue={first?.keys}>
						{@render items(Autocomplete.Item)}
					</Autocomplete.List>
				</Autocomplete.Root>
			{/if}
		{:else if control === 'Command'}
			{#if bound}<Command.Root bind:query={value} children={command} />
			{:else}<Command.Root query={first} {...more} children={command} />{/if}
		{:else if control === 'Checkbox'}
			{#if bound}
				<Checkbox.Root {name} aria-label="Yes" style={box} bind:checked={value} {disabled} />
			{:else}
				<Checkbox.Root
					{name}
					aria-label="Yes"
					style={box}
					defaultChecked={first}
					{disabled}
					{...more}
				/>
			{/if}
		{:else if control === 'Switch'}
			{#if bound}
				<Switch.Root {name} aria-label="Yes" style={box} bind:checked={value} {disabled} />
			{:else}
				<Switch.Root
					{name}
					aria-label="Yes"
					style={box}
					defaultChecked={first}
					{disabled}
					{...more}
				/>
			{/if}
		{:else if control === 'CheckboxGroup'}
			{#if bound}<CheckboxGroup.Root {name} bind:value {disabled} children={checkboxes} />
			{:else}<CheckboxGroup.Root {name} {...uncontrolled} children={checkboxes} />{/if}
		{:else if control === 'RadioGroup'}
			{#if bound}<RadioGroup.Root {name} bind:value {disabled} children={radios} />
			{:else}<RadioGroup.Root {name} {...uncontrolled} children={radios} />{/if}
		{:else if control === 'Slider' || control === 'SliderRange'}
			{#if bound}<Slider.Root {name} bind:value {disabled} children={slider} />
			{:else}<Slider.Root {name} {...uncontrolled} children={slider} />{/if}
		{:else if control === 'PinInput'}
			{#if bound}<PinInput.Root length={4} {name} bind:value {disabled} children={cells} />
			{:else}<PinInput.Root length={4} {name} {...uncontrolled} children={cells} />{/if}
		{:else if control === 'Rating'}
			{#if bound}<Rating.Root count={3} {name} bind:value {disabled} children={stars} />
			{:else}<Rating.Root count={3} {name} {...uncontrolled} children={stars} />{/if}
		{:else if control === 'ColorPicker'}
			{#if bound}<ColorPicker.Root {name} bind:value {disabled} children={hex} />
			{:else}<ColorPicker.Root {name} {...uncontrolled} children={hex} />{/if}
		{:else if control === 'DatePicker'}
			{#if bound}
				<DatePicker.Root bind:value {disabled}>{@render dates(DatePicker)}</DatePicker.Root>
			{:else}
				<DatePicker.Root {...uncontrolled}>{@render dates(DatePicker)}</DatePicker.Root>
			{/if}
		{:else if control === 'DateRangePicker'}
			{#if bound}<DateRangePicker.Root bind:value {disabled} children={range} />
			{:else}<DateRangePicker.Root {...uncontrolled} children={range} />{/if}
		{:else if control === 'TimePicker'}
			{#if bound}
				<TimePicker.Root bind:value {disabled} {...more}>
					{@render dates(TimePicker)}
				</TimePicker.Root>
			{:else}
				<TimePicker.Root {...uncontrolled}>{@render dates(TimePicker)}</TimePicker.Root>
			{/if}
		{:else if control === 'TransferList'}
			{#if bound}<TransferList.Root items={fruits} {name} bind:value children={lists} />
			{:else}
				<TransferList.Root items={fruits} {name} defaultValue={first} {...more} children={lists} />
			{/if}
		{:else if control === 'Mention'}
			<Mention.Root>
				{#if bound}<Mention.Input name="value" aria-label="Text" bind:value {disabled} />
				{:else}<Mention.Input name="value" aria-label="Text" {...uncontrolled} />{/if}
			</Mention.Root>
		{:else if control === 'TagsInput'}
			{#if bound}<TagsInput.Root name="value" bind:value {disabled} children={tags} />
			{:else}<TagsInput.Root name="value" {...uncontrolled} children={tags} />{/if}
		{/if}
	</div>
{/snippet}

{#if inField}
	<Form.Root data-testid="form" {errors} onreset={reset} onSubmit={() => {}}>
		<Field.Root name="value" data-testid="field">
			<Field.Label>Label</Field.Label>
			{@render field()}
			<Field.Error data-testid="error" />
		</Field.Root>
		<button type="reset">Reset</button>
	</Form.Root>
{:else}
	<form id="form" data-testid="form" onreset={reset}>
		{#if !outside}{@render field()}{/if}
		<button type="reset">Reset</button>
	</form>
{/if}
{#if outside}{@render field()}{/if}
<output data-testid="bound">{JSON.stringify(value) ?? 'undefined'}</output>
