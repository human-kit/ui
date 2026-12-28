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
		<Dialog.Overlay class="hkg-imp-overlay" />
		<Dialog.Content class="hkg-imp">
			<Panel {...panel} />
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<style>
	:global(:where(.hkg-imp-overlay)) {
		position: fixed;
		inset: 0;
		background: rgb(0 0 0 / 40%);
	}
	:global(:where(.hkg-imp)) {
		position: relative;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		width: min(820px, calc(100vw - 24px));
		max-height: calc(100dvh - 24px);
		overflow: auto;
		overscroll-behavior: contain;
		border: 1px solid color-mix(in srgb, CanvasText 16%, transparent);
		border-radius: var(--hkg-radius, 12px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 24px 64px rgb(0 0 0 / 28%);
		text-align: start;
	}
</style>
