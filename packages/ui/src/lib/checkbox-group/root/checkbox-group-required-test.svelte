<script lang="ts">
	import { CheckboxGroup } from '../index.js';

	type Props = {
		value?: string[];
		/** Follows `value` one way, as a parent with no binding. */
		given?: string[];
		more?: Record<string, unknown>;
		/** The boxes that are disabled. */
		disabledBoxes?: string[];
		outside?: boolean;
		fieldsetDisabled?: boolean;
		novalidate?: boolean;
		onsubmit?: (sent: string) => void;
	};

	let {
		value = $bindable(),
		given,
		more = { required: true, name: 'colors' },
		disabledBoxes = [],
		outside = false,
		fieldsetDisabled = false,
		novalidate = false,
		onsubmit
	}: Props = $props();
</script>

{#snippet group()}
	{#snippet boxes()}
		{#each ['red', 'green', 'blue'] as color (color)}
			<CheckboxGroup.Item
				value={color}
				form={outside ? 'required-form' : undefined}
				disabled={disabledBoxes.includes(color)}
				aria-label={color}
				style="display: inline-block; width: 20px; height: 20px"
			/>
		{/each}
	{/snippet}
	{#if given}
		<CheckboxGroup.Root value={given} {...more} aria-label="Colors" children={boxes} />
	{:else}
		<CheckboxGroup.Root bind:value {...more} aria-label="Colors" children={boxes} />
	{/if}
{/snippet}

<form
	id="required-form"
	{novalidate}
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit?.(new FormData(event.currentTarget).getAll('colors').join());
	}}
>
	<fieldset disabled={fieldsetDisabled}>
		{#if !outside}{@render group()}{/if}
	</fieldset>
	<button>Send</button>
</form>
{#if outside}{@render group()}{/if}
