<script lang="ts">
	import { Autocomplete } from '../autocomplete/index.js';
	import { Checkbox } from '../checkbox/index.js';
	import { CheckboxGroup } from '../checkbox-group/index.js';
	import { ComboBox } from '../combobox/index.js';
	import { NumberField } from '../numberfield/index.js';
	import { PinInput } from '../pin-input/index.js';
	import { RadioGroup } from '../radio-group/index.js';
	import { Rating } from '../rating/index.js';
	import { Select } from '../select/index.js';
	import { Switch } from '../switch/index.js';

	export type RefusedSubmitKind =
		| 'select'
		| 'checkbox'
		| 'checkbox-group'
		| 'switch'
		| 'radio'
		| 'rating'
		| 'half-rating'
		| 'pin-input'
		| 'combobox'
		| 'autocomplete'
		| 'number';

	let { kind = 'checkbox', record }: { kind?: RefusedSubmitKind; record?: (type: string) => void } =
		$props();

	let refused = $state(0);
	let submitted = $state(0);
	const items = [
		{ id: 'a', label: 'Apple' },
		{ id: 'b', label: 'Banana' }
	];
</script>

<!-- The submit button is right under the control: the message of the browser is over it. -->
<form
	oninvalidcapture={() => (refused += 1)}
	onsubmit={(event) => {
		event.preventDefault();
		submitted += 1;
	}}
>
	<div data-testid="control">
		{#if kind === 'select'}
			<Select.Root required name="field" {items}>
				<Select.Trigger aria-label="Field"><Select.Value /></Select.Trigger>
				<Select.Popover>
					<Select.List>
						{#each items as item (item.id)}
							<Select.Item id={item.id}>{item.label}</Select.Item>
						{/each}
					</Select.List>
				</Select.Popover>
			</Select.Root>
		{:else if kind === 'checkbox'}
			<Checkbox.Root required name="field" aria-label="Field" class="box" />
		{:else if kind === 'checkbox-group'}
			<CheckboxGroup.Root required name="field" aria-label="Field">
				<Checkbox.Root value="a" aria-label="A" class="box" />
				<Checkbox.Root value="b" aria-label="B" class="box" />
			</CheckboxGroup.Root>
		{:else if kind === 'switch'}
			<Switch.Root required name="field" aria-label="Field" class="box">
				<Switch.Thumb />
			</Switch.Root>
		{:else if kind === 'radio'}
			<RadioGroup.Root required name="field" aria-label="Field">
				<RadioGroup.Item value="a" aria-label="A" class="box" />
				<RadioGroup.Item value="b" aria-label="B" class="box" />
			</RadioGroup.Root>
		{:else if kind === 'rating' || kind === 'half-rating'}
			<Rating.Root
				required
				name="field"
				count={2}
				precision={kind === 'rating' ? 1 : 0.5}
				aria-label="Field"
			>
				<Rating.Item class="box" />
				<Rating.Item class="box" />
			</Rating.Root>
		{:else if kind === 'pin-input'}
			<PinInput.Root required name="field" length={2} aria-label="Field">
				<PinInput.Cell />
				<PinInput.Cell />
			</PinInput.Root>
		{:else if kind === 'combobox'}
			<ComboBox.Root>
				<ComboBox.Input
					required
					aria-label="Field"
					onfocus={() => record?.('focus')}
					onblur={() => record?.('blur')}
				/>
				<ComboBox.Popover>
					<ComboBox.List>
						{#each items as item (item.id)}
							<ComboBox.Item id={item.id} textValue={item.label}>{item.label}</ComboBox.Item>
						{/each}
					</ComboBox.List>
				</ComboBox.Popover>
			</ComboBox.Root>
		{:else if kind === 'autocomplete'}
			<Autocomplete.Root aria-label="Field">
				<Autocomplete.Input required aria-label="Field" />
			</Autocomplete.Root>
		{:else if kind === 'number'}
			<NumberField.Root required defaultValue={null}>
				<NumberField.Group>
					<NumberField.Input aria-label="Field" />
					<NumberField.Increment>+</NumberField.Increment>
				</NumberField.Group>
			</NumberField.Root>
		{/if}
	</div>
	<button type="submit" style="display: block; width: 260px; height: 24px">Submit</button>
</form>

<output data-testid="refused">{refused}</output>
<output data-testid="submitted">{submitted}</output>

<style>
	:global(.box) {
		display: inline-block;
		width: 16px;
		height: 16px;
	}
</style>
