<script lang="ts">
	import { Rating } from '../rating/index.js';

	type Props = {
		value?: number;
		defaultValue?: number;
		controlledValue?: boolean;
		count?: number;
		precision?: number;
		allowClear?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		required?: boolean;
		invalid?: boolean;
		dir?: 'ltr' | 'rtl';
		onChange?: (value: number) => void;
	};

	let {
		value = $bindable(),
		defaultValue,
		controlledValue = false,
		count = 5,
		precision = 1,
		allowClear = true,
		disabled = false,
		readonly = false,
		required = false,
		invalid = false,
		dir = 'ltr',
		onChange
	}: Props = $props();
</script>

<div {dir}>
	<Rating.Root
		bind:value
		{defaultValue}
		{controlledValue}
		{count}
		{precision}
		{allowClear}
		{disabled}
		{readonly}
		{required}
		{invalid}
		{onChange}
		name="quality"
		data-testid="root"
	>
		<Rating.Label data-testid="label">Quality</Rating.Label>
		<Rating.Output data-testid="output" />
		{#each { length: count } as _, index (index)}
			<Rating.Item
				data-testid="item-{index}"
				style="display: inline-block; width: 20px; height: 20px;"
			/>
		{/each}
	</Rating.Root>
	<output data-testid="bound">{String(value)}</output>
</div>
