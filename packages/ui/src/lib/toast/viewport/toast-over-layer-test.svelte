<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Popover } from '../../popover/index.js';
	import ModalFloating from '../../primitives/modal-floating-matrix-test.svelte';
	import { Toast } from '../index.js';
	import type { ToastManager } from '../index.js';

	type Props = ComponentProps<typeof ModalFloating> & {
		viewportStyle?: string;
		viewportClass?: string;
		onManager: (manager: ToastManager) => void;
		onPress: (name: string) => void;
	};

	let { viewportStyle, viewportClass, onManager, onPress, ...surface }: Props = $props();

	let manager = $state<ToastManager>();

	$effect(() => {
		if (manager) onManager(manager);
	});
</script>

<Toast.Provider bind:manager timeout={0}>
	<!-- Before the surfaces, thus its portal comes before their panels in the page. -->
	<Toast.Viewport
		data-testid="viewport"
		class="toast-viewport {viewportClass ?? ''}"
		style={viewportStyle}
	>
		{#snippet children(toast)}
			<Toast.Root {toast} style="background: white; width: 200px;">
				<Toast.Content>
					<Toast.Title data-testid="body" />
					<!-- A text that a mouse can select. -->
					<Toast.Description data-testid="text" data-hk-swipe-ignore="mouse" />
				</Toast.Content>
				<input data-testid="field" aria-label="Reply" />
				<Popover.Root>
					<Popover.Trigger data-testid="more">More</Popover.Trigger>
					<Popover.Content nonModal data-testid="more-panel">More of it</Popover.Content>
				</Popover.Root>
				<button type="button" data-testid="own" onclick={() => onPress('own')}>Own</button>
				<Toast.Action data-testid="action" onclick={() => onPress('action')}>Undo</Toast.Action>
				<Toast.Close data-testid="close" aria-label="Close" onclick={() => onPress('close')}>
					x
				</Toast.Close>
			</Toast.Root>
		{/snippet}
	</Toast.Viewport>
	<ModalFloating {...surface} />
</Toast.Provider>

<style>
	/* Room around the toasts, to press the viewport and not a toast. */
	:global(.toast-viewport) {
		position: fixed;
		inset-block-end: 0;
		inset-inline-end: 0;
		padding: 24px;
	}

	:global(.toast-viewport.under) {
		z-index: 5;
	}
</style>
