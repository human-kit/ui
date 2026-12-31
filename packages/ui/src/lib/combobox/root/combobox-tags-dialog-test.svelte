<script lang="ts">
	import Dialog from '../../dialog/index.js';
	import ComboBox from './combobox-multiselect-test.svelte';
</script>

<Dialog.Root defaultOpen>
	<Dialog.Portal>
		<Dialog.Content aria-label="Fruits">
			<ComboBox value={['apple', 'banana']} />
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
