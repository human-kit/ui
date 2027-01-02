<!-- A search field of the library, with its clear button inside. -->
<script lang="ts">
	import * as SearchField from '../../search-field/index.parts.js';
	import Icon from '../icon.svelte';

	let {
		value = $bindable(),
		label,
		clear,
		class: className = '',
		onkeydown
	}: {
		value: string;
		/** The name of the field. It is also the text in the empty field. */
		label: string;
		/** The name of the clear button. Without it, the one of the library in the language of the grid. */
		clear?: string;
		class?: string;
		onkeydown?: (event: KeyboardEvent) => void;
	} = $props();
</script>

<SearchField.Root bind:value class="hkg-search {className}">
	<SearchField.Input class="hkg-in" aria-label={label} placeholder={label} {onkeydown} />
	<SearchField.Clear class="hkg-search-clear" aria-label={clear}>
		<Icon name="close" />
	</SearchField.Clear>
</SearchField.Root>
