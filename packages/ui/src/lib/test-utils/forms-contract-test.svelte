<script lang="ts">
	import Input from '../input/index.js';
	import TextArea from '../textarea/index.js';
	import { Checkbox } from '../checkbox/index.js';
	import { Switch } from '../switch/index.js';
	import { RadioGroup } from '../radio-group/index.js';
	import { Slider } from '../slider/index.js';
	import { NumberField } from '../numberfield/index.js';

	type Props = {
		kind: 'input' | 'textarea' | 'checkbox' | 'switch' | 'radio' | 'slider' | 'number';
		disabled?: boolean;
		readonly?: boolean;
		invalid?: boolean;
		required?: boolean;
		/** The start value, in the uncontrolled mode. */
		defaultValue?: string | number | boolean;
		/** The value the owner holds, in the controlled mode. */
		value?: string | number | boolean;
		controlled?: boolean;
		min?: number;
		max?: number;
		step?: number;
		onChange?: (value: unknown) => void;
	};

	let {
		kind,
		disabled = false,
		readonly = false,
		invalid = false,
		required = false,
		defaultValue,
		value = $bindable(),
		controlled = false,
		min,
		max,
		step,
		onChange
	}: Props = $props();

	let text = $state(String(defaultValue ?? ''));
	let flag = $state(Boolean(defaultValue));
	let choice = $state(String(defaultValue ?? ''));
	let level = $state(typeof defaultValue === 'number' ? defaultValue : 50);
	let amount = $state<number | null>(typeof defaultValue === 'number' ? defaultValue : null);
	function report(next: unknown) {
		onChange?.(next);
	}
</script>

{#if kind === 'input'}
	<Input
		aria-label="Field"
		{disabled}
		{readonly}
		{invalid}
		{required}
		value={controlled ? String(value ?? '') : text}
		oninput={(event) => {
			text = event.currentTarget.value;
			report(text);
		}}
	/>
{:else if kind === 'textarea'}
	<TextArea
		aria-label="Field"
		{disabled}
		{readonly}
		{invalid}
		{required}
		value={controlled ? String(value ?? '') : text}
		oninput={(event) => {
			text = event.currentTarget.value;
			report(text);
		}}
	/>
{:else if kind === 'checkbox'}
	<Checkbox.Root
		aria-label="Field"
		{disabled}
		{readonly}
		{required}
		checked={controlled ? Boolean(value) : flag}
		controlledChecked={controlled}
		onCheckedChange={(next) => {
			flag = next;
			report(next);
		}}
	/>
{:else if kind === 'switch'}
	<Switch.Root
		aria-label="Field"
		{disabled}
		{readonly}
		{required}
		checked={controlled ? Boolean(value) : flag}
		controlledChecked={controlled}
		onCheckedChange={(next) => {
			flag = next;
			report(next);
		}}
	>
		<Switch.Thumb />
	</Switch.Root>
{:else if kind === 'radio'}
	<RadioGroup.Root
		aria-label="Field"
		{disabled}
		{readonly}
		{required}
		value={controlled ? String(value ?? '') : choice}
		onChange={(next) => {
			choice = String(next);
			report(next);
		}}
	>
		<RadioGroup.Item value="a" aria-label="A" />
		<RadioGroup.Item value="b" aria-label="B" />
		<RadioGroup.Item value="c" aria-label="C" />
	</RadioGroup.Root>
{:else if kind === 'slider'}
	<Slider.Root
		aria-label="Field"
		{disabled}
		{readonly}
		{invalid}
		{min}
		{max}
		{step}
		value={controlled ? Number(value ?? 0) : level}
		controlledValue={controlled}
		onChange={(next) => {
			level = Number(next);
			report(next);
		}}
	>
		<Slider.Track style="width: 200px; height: 8px;">
			<Slider.Fill />
			<Slider.Thumb aria-label="Level" style="width: 16px; height: 16px;" />
		</Slider.Track>
	</Slider.Root>
{:else}
	<NumberField.Root
		{disabled}
		{readonly}
		{invalid}
		{required}
		{min}
		{max}
		{step}
		incrementAriaLabel="Plus"
		decrementAriaLabel="Minus"
		value={controlled ? (value === undefined ? null : Number(value)) : amount}
		onChange={(next) => {
			amount = next;
			report(next);
		}}
	>
		<NumberField.Group>
			<NumberField.Decrement>-</NumberField.Decrement>
			<NumberField.Input aria-label="Field" />
			<NumberField.Increment>+</NumberField.Increment>
		</NumberField.Group>
	</NumberField.Root>
{/if}
