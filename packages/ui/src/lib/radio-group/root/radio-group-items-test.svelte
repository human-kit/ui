<script lang="ts">
	import { RadioGroup, type RadioGroupRootProps } from '../index.js';

	type Props = Omit<RadioGroupRootProps, 'children'> & {
		items: string[];
		onsubmit?: (event: SubmitEvent) => void;
		fieldsetDisabled?: boolean;
	};
	let { items, value = $bindable(), onsubmit, fieldsetDisabled, ...rest }: Props = $props();
</script>

<form {onsubmit} data-testid="form">
	<fieldset disabled={fieldsetDisabled}>
		<RadioGroup.Root bind:value aria-label="Items" {...rest}>
			{#each items as item (item)}
				<RadioGroup.Item id="item-{item}" value={item} data-testid={item}>{item}</RadioGroup.Item>
				<label for="item-{item}" data-testid="label-{item}">{item}</label>
			{/each}
		</RadioGroup.Root>
	</fieldset>
	<button>Save</button>
</form>
