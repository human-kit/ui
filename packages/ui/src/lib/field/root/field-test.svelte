<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Input from '../../input/index.js';
	import { Field } from '../index.js';

	let {
		persistent = false,
		showDescription = true,
		showLabel = true,
		inputId,
		describedBy,
		ariaLabel,
		second = false,
		swap = false,
		list = false,
		...props
	}: ComponentProps<typeof Field.Root> & {
		persistent?: boolean;
		showDescription?: boolean;
		showLabel?: boolean;
		inputId?: string;
		describedBy?: string;
		ariaLabel?: string;
		second?: boolean;
		swap?: boolean;
		list?: boolean;
	} = $props();

	const elements = $state<{
		root?: HTMLDivElement | null;
		label?: HTMLLabelElement | null;
		description?: HTMLDivElement | null;
		error?: HTMLDivElement | null;
	}>({});
</script>

<!-- Each part accepts a reference that is `undefined`. -->
<Field.Root name="city" {...props} bind:element={elements.root} data-testid="field">
	{#if showLabel}
		<Field.Label bind:element={elements.label} data-testid="label">City</Field.Label>
	{/if}
	{#if swap}
		<Input data-testid="swapped" />
	{:else}
		<Input id={inputId} aria-describedby={describedBy} aria-label={ariaLabel} data-testid="input" />
	{/if}
	{#if second}<Input aria-label="Second" data-testid="second" />{/if}
	{#if showDescription}
		<Field.Description {persistent} bind:element={elements.description} data-testid="description">
			Where you live
		</Field.Description>
	{/if}
	<Field.Error bind:element={elements.error} data-testid="error">
		{#snippet children(errors)}
			{#if list}
				<ul>
					{#each errors as error (error)}<li>{error}</li>{/each}
				</ul>
			{:else}
				{errors[0]}
			{/if}
		{/snippet}
	</Field.Error>
</Field.Root>
<p id="own">Own text</p>
<output data-testid="elements">
	{Object.values(elements)
		.map((element) => element?.localName)
		.join()}
</output>
