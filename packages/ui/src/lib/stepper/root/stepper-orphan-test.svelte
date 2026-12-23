<script lang="ts">
	import * as Stepper from '../index.parts.js';

	let {
		part
	}: {
		part:
			| 'List'
			| 'Item'
			| 'Trigger'
			| 'Indicator'
			| 'Title'
			| 'Description'
			| 'Separator'
			| 'Content'
			| 'Previous'
			| 'Next';
	} = $props();

	const Part = $derived(Stepper[part] as typeof Stepper.Content);
</script>

{#if ['Trigger', 'Indicator', 'Title', 'Description', 'Separator'].includes(part)}
	<Stepper.Root><Part value="a" /></Stepper.Root>
{:else}
	<Part value="a" />
{/if}
