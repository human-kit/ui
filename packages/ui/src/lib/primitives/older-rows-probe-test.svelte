<script lang="ts">
	import { untrack } from 'svelte';
	import { useAutocompleteContext } from '../autocomplete/root/context.js';
	import { useComboBoxContext } from '../combobox/root/context.js';

	// A part of the consumer that calls the context from an effect, such as a voice button.
	let { auto = false, text = '', clear = false } = $props();

	const combobox = untrack(() => auto) ? undefined : useComboBoxContext();
	const ctx = combobox ?? useAutocompleteContext();

	$effect(() => {
		if (text) ctx.setInputValue(text);
	});
	$effect(() => {
		if (clear) combobox?.clearSelection();
	});
</script>
