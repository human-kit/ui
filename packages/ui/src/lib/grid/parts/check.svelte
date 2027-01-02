<!-- A checkbox of the library, with the sign of its state. -->
<script lang="ts">
	import * as Checkbox from '../../checkbox/index.parts.js';
	import Icon from '../icon.svelte';

	let {
		checked,
		mixed = false,
		disabled = false,
		onchange,
		...rest
	}: {
		checked: boolean;
		mixed?: boolean;
		disabled?: boolean;
		onchange: (checked: boolean) => void;
		id?: string;
		'aria-label'?: string;
		'aria-describedby'?: string;
		onkeydown?: (event: KeyboardEvent) => void;
		[attribute: `data-${string}`]: unknown;
	} = $props();
</script>

<Checkbox.Root
	{...rest}
	class="hkg-box"
	{checked}
	indeterminate={mixed}
	controlledChecked
	controlledIndeterminate
	{disabled}
	onCheckedChange={onchange}
>
	{#if mixed}<Icon name="minus" />{:else if checked}<Icon name="check" />{/if}
</Checkbox.Root>
