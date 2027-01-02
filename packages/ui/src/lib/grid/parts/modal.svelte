<!-- A dialog of a module: the Dialog of the library with a title and a button that closes it. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Dialog from '../../dialog/index.parts.js';
	import Icon from '../icon.svelte';

	let {
		open,
		title,
		close,
		wide = false,
		rtl = false,
		onclose,
		children,
		...rest
	}: {
		open: boolean;
		title: string;
		/** The name of the button that closes the dialog. Without it, the content has its own. */
		close?: string;
		/** As wide as a table or a chart needs. */
		wide?: boolean;
		rtl?: boolean;
		onclose: () => void;
		children: Snippet;
		[attribute: `data-${string}`]: unknown;
	} = $props();
</script>

<Dialog.Root
	{open}
	onOpenChange={(next) => {
		if (!next) onclose();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="hkg-overlay" />
		<Dialog.Content
			{...rest}
			class="hkg-modal"
			data-wide={wide ? '' : undefined}
			dir={rtl ? 'rtl' : undefined}
		>
			<div class="hkg-modal-head">
				<Dialog.Title class="hkg-title">{title}</Dialog.Title>
				{#if close}
					<Dialog.Close class="hkg-btn hkg-icon" data-plain aria-label={close}>
						<Icon name="close" />
					</Dialog.Close>
				{/if}
			</div>
			{@render children()}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
