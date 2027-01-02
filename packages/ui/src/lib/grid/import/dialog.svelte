<!--
	The dialog of the import. It loads when it opens the first time.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as Dialog from '../../dialog/index.parts.js';
	import Panel from './panel.svelte';

	let {
		open = $bindable(),
		onclose,
		panel
	}: { open: boolean; onclose: () => void; panel: ComponentProps<typeof Panel> } = $props();
</script>

<Dialog.Root
	bind:open
	onOpenChange={(next) => {
		if (!next) onclose();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="hkg-overlay" />
		<Dialog.Content class="hkg-modal hkg-imp" data-wide>
			<Panel {...panel} />
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
