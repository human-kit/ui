<script lang="ts">
	import { Dialog } from '../index.js';

	type Props = {
		extra?: boolean;
		labelledBy?: string;
		contentClass?: string;
	};

	let { extra = false, labelledBy, contentClass = 'panel' }: Props = $props();
</script>

<Dialog.Root defaultOpen>
	<Dialog.Trigger>Open</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Overlay
			data-testid="overlay"
			class="backdrop"
			{...extra ? { 'data-extra': 'yes' } : {}}
		/>
		<Dialog.Content
			data-testid="content"
			class={contentClass}
			{...labelledBy ? { 'aria-labelledby': labelledBy } : {}}
			{...extra ? { 'data-extra': 'yes' } : {}}
		>
			<Dialog.Title data-testid="title" class="heading" {...extra ? { 'data-extra': 'yes' } : {}}>
				Delete project
			</Dialog.Title>
			<Dialog.Description data-testid="description" id="custom-description">
				This action cannot be undone.
			</Dialog.Description>
			<span id="other-name">Other name</span>
			<Dialog.Close>Cancel</Dialog.Close>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
